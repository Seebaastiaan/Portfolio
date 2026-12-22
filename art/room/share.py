"""Renders the photo behind the share image: the room from the door, televisions on.

    blender -b work/room.blend -P share.py
"""
import bpy, math, os
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work", "share.png")
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices(); [setattr(d, "use", d.type == "OPTIX") for d in p.devices]
s = bpy.context.scene; s.cycles.device = "GPU"; s.cycles.samples = 256; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = 1200, 630; s.render.resolution_percentage = 100
for i in range(1, 6): bpy.data.materials[f"screen{i}"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.15
c = bpy.data.objects["share"]; c.location = (-.05, -1.7, 1.6); c.rotation_euler[2] = 0; c.data.angle = math.radians(56); c.data.shift_x = -.215; s.camera = c; s.view_settings.exposure += .35
s.render.image_settings.file_format = "PNG"; s.render.filepath = out; bpy.ops.render.render(write_still=True); print("@@ share", out)
