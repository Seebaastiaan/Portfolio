# The room's art

Everything in `public/room` except the project clips is generated from this folder.

1. `npm install` here, then `node fetch.mjs` downloads the CC0 models listed in [CREDITS.md](../../CREDITS.md).
2. `node draw.mjs` draws the room's own textures. They are already in `textures`; run it only after changing them.
3. `blender -b --factory-startup -P scene.py` builds the room and saves `work/room.blend`.
4. `blender -b work/room.blend -P preview.py -- 40 seat lobby` renders quick views to judge the light.
5. `blender -b work/room.blend -P bake.py` bakes the light. It takes about 9 minutes on an RTX 3050. Each part is also baked with the lamp off.
6. `node compress.mjs` writes the final files to `public/room`.
7. `blender -b work/room.blend -P share.py` renders the photo behind the share image, `assets/room.jpg`.

Made with Blender 4.5. The bake expects an NVIDIA card with OptiX.

If something moves in `scene.py`, copy the new positions from `work/layout.json` to [`components/room/layout.ts`](../../components/room/layout.ts), so the buttons stay on top of the objects.
