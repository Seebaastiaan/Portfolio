/**
 * Downloads the CC0 models and materials the room is built from.
 *
 *   node fetch.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "work", "ph");

const models = {
  "1k": [
    "baseball_01",
    "cardboard_box_01",
    "classic_laptop",
    "clipboard",
    "desk_lamp_arm_01",
    "food_apple_01",
    "food_avocado_01",
    "food_lime_01",
    "lemon",
    "metal_toolbox",
    "small_wooden_table_01",
    "stationery_supplies",
  ],
  "2k": ["SchoolChair_01", "Television_01", "metal_office_desk", "television_02"],
};
const materials = {
  "1k": ["weathered_planks"],
  "2k": ["floor_tiles_06", "painted_plaster_wall", "wood_table_worn"],
};
const listed = (group) =>
  Object.entries(group).flatMap(([size, ids]) => ids.map((id) => [id, size]));

const get = async (url) => {
  const response = await fetch(url, {
    headers: { "user-agent": "asset-fetch" },
  });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
};

const save = async (url, folder, path) => {
  const file = normalize(join(folder, path));
  if (!file.startsWith(folder + sep)) throw new Error(`Unexpected path ${path}`);
  const bytes = Buffer.from(await (await get(url)).arrayBuffer());
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, bytes);
};

const filesOf = async (id) =>
  (await get(`https://api.polyhaven.com/files/${id}`)).json();

const jobs = [
  ...listed(models).map(async ([id, size]) => {
    const { url, include } = (await filesOf(id)).gltf[size].gltf;
    const folder = join(OUT, "m", id);
    await Promise.all([
      save(url, folder, `${id}.gltf`),
      ...Object.entries(include).map(([path, file]) =>
        save(file.url, folder, path),
      ),
    ]);
  }),
  ...listed(materials).map(async ([id, size]) => {
    const files = await filesOf(id);
    const folder = join(OUT, "t", id);
    await Promise.all([
      save(files.Diffuse[size].jpg.url, folder, "col.jpg"),
      save(files.Rough[size].jpg.url, folder, "rough.jpg"),
    ]);
  }),
];
await Promise.all(jobs);
console.log(`${jobs.length} assets in ${OUT}`);
