"""Quick renders to judge the light before baking.

    blender -b work/room.blend -P preview.py -- 40 seat lobby stand-off

Add "-off" to a camera's name to see it with the televisions off.
"""
import bpy, os, sys
a = sys.argv[sys.argv.index("--") + 1:]; spp, cams = int(a[0]), a[1:]; WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work")
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices(); [setattr(d, "use", d.type == "OPTIX") for d in p.devices]
s = bpy.context.scene; s.cycles.samples = spp; s.render.resolution_x, s.render.resolution_y = 1200, 750
for c in cams:
    off = c.endswith("-off"); k = c.replace("-off", "")
    for i in range(1, 6): bpy.data.materials[f"screen{i}"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0 if off else 2.6
    s.camera = bpy.data.objects[k]; s.render.filepath = f"{WORK}/preview/{c}.png"; bpy.ops.render.render(write_still=True); print("@@", c)
