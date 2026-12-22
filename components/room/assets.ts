/** Downloads the room: its meshes, its baked light and the view outside. */
import {
  type BufferGeometry,
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Matrix4,
  Mesh,
  RedFormat,
  SRGBColorSpace,
  Texture,
  type WebGLRenderer,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

const FOLDER = "/room";

/** The three groups that share a baked texture. */
export const atlases = ["wall", "desk", "room"] as const;
export type Atlas = (typeof atlases)[number];

export interface Piece {
  geometry: BufferGeometry;
  matrix: Matrix4;
}

export interface RoomAssets {
  pieces: Map<string, Piece>;
  light: Record<Atlas, { base: Texture; glow: Texture }>;
  city: Texture;
}

// Unlike an <img>, a bitmap is decoded away from the main thread.
const pictures = new ImageBitmapLoader().setOptions({
  premultiplyAlpha: "none",
  colorSpaceConversion: "none",
});

/** Hands a texture to the graphics card in a task of its own. */
async function upload(texture: Texture, gl: WebGLRenderer) {
  await new Promise((resolve) => setTimeout(resolve));
  gl.initTexture(texture);
  return texture;
}

/** A picture for a glTF surface, whose texture coordinates start at the top. */
export async function loadPicture(
  url: string,
  gl: WebGLRenderer,
  settings: Partial<Pick<Texture, "format" | "colorSpace">> = {},
) {
  const bitmap = await pictures.loadAsync(url);
  const texture = Object.assign(new Texture(bitmap), settings);
  texture.flipY = false;
  texture.needsUpdate = true;
  texture.onUpdate = () => bitmap.close();
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  return upload(texture, gl);
}

/** The same light without the lamp, for whoever switches it off. */
export async function loadDark(
  gl: WebGLRenderer,
): Promise<Record<Atlas, Texture>> {
  const [wall, desk, room] = await Promise.all(
    atlases.map((name) => loadPicture(`${FOLDER}/${name}-dark.webp`, gl)),
  );
  return { wall, desk, room };
}

export async function loadRoom(gl: WebGLRenderer): Promise<RoomAssets> {
  const ktx2 = new KTX2Loader()
    .setTranscoderPath(`${FOLDER}/basis/`)
    .detectSupport(gl);
  const light = async (name: string) => {
    const texture = await ktx2.loadAsync(`${FOLDER}/${name}.ktx2`);
    texture.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    return upload(texture, gl);
  };

  // What each group of televisions adds: only brightness, so only one channel.
  const glow = (name: Atlas) =>
    loadPicture(`${FOLDER}/${name}-glow.webp`, gl, { format: RedFormat });

  try {
    const [model, city, ...lights] = await Promise.all([
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(`${FOLDER}/room.glb`),
      loadPicture(`${FOLDER}/city.jpg`, gl, { colorSpace: SRGBColorSpace }),
      light("wall"),
      glow("wall"),
      light("desk"),
      glow("desk"),
      // Plain walls in the dark: the smooth gradients that KTX2 breaks into blocks.
      loadPicture(`${FOLDER}/room.webp`, gl),
      glow("room"),
    ]);

    const pieces = new Map<string, Piece>();
    model.scene.updateMatrixWorld(true);
    model.scene.traverse((object) => {
      if (object instanceof Mesh) {
        pieces.set(object.name, {
          geometry: object.geometry,
          matrix: object.matrixWorld.clone(),
        });
      }
    });

    const [wall, wallGlow, desk, deskGlow, room, roomGlow] = lights;
    return {
      pieces,
      city,
      light: {
        wall: { base: wall, glow: wallGlow },
        desk: { base: desk, glow: deskGlow },
        room: { base: room, glow: roomGlow },
      },
    };
  } finally {
    ktx2.dispose();
  }
}
