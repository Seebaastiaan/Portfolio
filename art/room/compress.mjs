/**
 * Turns the baked room into what the site downloads, in public/room.
 *
 *   node compress.mjs
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import { prune, quantize, reorder, weld } from "@gltf-transform/functions";
import { encodeToKTX2 } from "ktx2-encoder";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const HERE = dirname(fileURLToPath(import.meta.url));
const BAKED = join(HERE, "work", "baked");
const OUT = join(HERE, "..", "..", "public", "room");

async function meshes() {
  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  const document = await io.read(join(BAKED, "room.glb"));
  const root = document.getRoot();

  // The light is in the textures: positions and one set of coordinates are enough.
  for (const primitive of root.listMeshes().flatMap((m) => m.listPrimitives())) {
    primitive.setMaterial(null);
    for (const semantic of primitive.listSemantics()) {
      if (semantic !== "POSITION" && semantic !== "TEXCOORD_0") {
        primitive.setAttribute(semantic, null);
      }
    }
  }
  for (const node of root.listNodes()) {
    node.setName(node.getName().replace(/\.\d+$/, ""));
  }

  await document.transform(
    weld(),
    prune({ keepAttributes: true }),
    reorder({ encoder: MeshoptEncoder, target: "size" }),
    quantize({
      quantizePosition: 14,
      quantizeTexcoord: 13,
      quantizationVolume: "mesh",
    }),
  );
  document
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(OUT, "room.glb"), document);
  return "room.glb";
}

const pixels = async (buffer) => {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    data: new Uint8Array(data),
    width: info.width,
    height: info.height,
  };
};

async function ktx2(name, qualityLevel, size) {
  let image = sharp(join(BAKED, `${name}.png`)).removeAlpha();
  if (size) image = image.resize(size, size, { kernel: "lanczos3" });
  const bytes = await encodeToKTX2(await image.png().toBuffer(), {
    isUASTC: false,
    generateMipmap: true,
    isYFlip: false,
    isPerceptual: false,
    isSetKTX2SRGBTransferFunc: false,
    qualityLevel,
    compressionLevel: 2,
    imageDecoder: pixels,
  });
  await writeFile(join(OUT, `${name}.ktx2`), bytes);
  return `${name}.ktx2`;
}

/** Smooth gradients in the dark, which KTX2 at this size breaks into blocks. */
async function walls() {
  await sharp(join(BAKED, "room.png"))
    .removeAlpha()
    .webp({ quality: 94, effort: 6, smartSubsample: true })
    .toFile(join(OUT, "room.webp"));
  return "room.webp";
}

/** The same light with the lamp off: only fetched by whoever switches it off. */
async function dark(name) {
  await sharp(join(BAKED, `${name}-dark.png`))
    .removeAlpha()
    .webp({ quality: 95, effort: 6, smartSubsample: true })
    .toFile(join(OUT, `${name}-dark.webp`));
  return `${name}-dark.webp`;
}

/**
 * What the three groups of televisions add, as three grey pictures one above
 * the other. In the channels of a single picture they would smear together.
 */
async function glow(name) {
  const { data, info } = await sharp(join(BAKED, `${name}-glow.png`))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const size = width * height;
  const stack = Buffer.alloc(size * 3);
  for (let channel = 0; channel < 3; channel++) {
    for (let i = 0; i < size; i++) {
      stack[channel * size + i] = data[i * 3 + channel];
    }
  }
  await sharp(stack, { raw: { width, height: height * 3, channels: 1 } })
    .webp({ quality: 92, effort: 6 })
    .toFile(join(OUT, `${name}-glow.webp`));
  return `${name}-glow.webp`;
}

async function city() {
  await sharp(await readFile(join(HERE, "textures", "city.png")))
    .resize(1536)
    .jpeg({ quality: 72, mozjpeg: true })
    .toFile(join(OUT, "city.jpg"));
  return "city.jpg";
}

const files = await Promise.all([
  meshes(),
  walls(),
  city(),
  ktx2("wall", 255),
  ktx2("desk", 255, 3072),
  glow("wall"),
  glow("desk"),
  glow("room"),
  dark("wall"),
  dark("desk"),
  dark("room"),
]);
for (const file of files) {
  const { size } = await stat(join(OUT, file));
  console.log(`${file} ${Math.round(size / 1024)} KB`);
}
