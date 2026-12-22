"""Joins the room into three atlases, bakes its light and exports the meshes.

    blender -b work/room.blend -P bake.py -- [size] [samples] [atlas,atlas]

The light is baked as seen from the chair (from the door for the room itself),
so the shine on metal and varnish stays where a visitor would see it.
"""
import bpy, bmesh, sys, math, time, os
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work", "baked"); RES, SPP = int(a[0]) if a else 2048, int(a[1]) if len(a) > 1 else 128
os.makedirs(OUT, exist_ok=True); D = math.radians; t0 = time.time(); log = lambda *x: print("@@", f"{time.time()-t0:.0f}s", *x, flush=True)
pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices(); [setattr(d, "use", d.type == "OPTIX") for d in pr.devices]
sc = bpy.context.scene; sc.cycles.device = "GPU"; col = sc.collection
NODES = {"ReelL": 1, "ReelR": 2, "Ball": 3, "Mask": 4, "Egg": 5}  # parts that move on their own
reels = {o.name: o.matrix_world.copy() for o in bpy.data.objects if o.name.startswith("Reel")}
objs = [o for o in bpy.data.objects if o.type == "MESH" and o.get("atlas")]
# freeze transforms, remembering each part's own coordinates for its textures
for o in objs:
    if o.data.users > 1: o.data = o.data.copy()
    at = o.data.attributes.new("oco", "FLOAT_VECTOR", "POINT"); co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", co); at.data.foreach_set("vector", co)
    nd = o.data.attributes.new("node", "INT", "FACE"); nd.data.foreach_set("value", [NODES.get(o.get("node"), 0)] * len(o.data.polygons))
    ph = o.data.attributes.new("ph", "INT", "FACE"); ph.data.foreach_set("value", [1 if o.get("ph") else 0] * len(o.data.polygons))
    wt = o.data.attributes.new("wt", "FLOAT", "FACE"); wt.data.foreach_set("value", [o.get("weight", 1.)] * len(o.data.polygons))
    if o.data.uv_layers: o.data.uv_layers[0].name = "UVMap"
    for u in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(u)
    mw = o.matrix_world.copy(); o.parent = None; o.data.transform(mw)
    if mw.determinant() < 0: o.data.flip_normals()
    o.matrix_world.identity(); 
for m in bpy.data.materials:
    if not m.use_nodes: continue
    n, l = m.node_tree.nodes, m.node_tree.links
    for t in [x for x in n if x.type == "TEX_COORD"]:
        at = n.new("ShaderNodeAttribute"); at.attribute_name = "oco"
        for k in list(t.outputs["Object"].links): l.new(at.outputs["Vector"], k.to_socket)
# The televisions multiply their colour by a vertex colour the other parts lack.
# Once joined it reads as black, so fold it in while it is still plain white.
for o in objs:
    for c in o.data.color_attributes:
        v = np.empty(len(c.data) * 4, np.float32); c.data.foreach_get("color", v)
        if v.min() < .999: raise SystemExit(f"{o.name}: vertex colour is not white ({v.min():.3f})")
for m in bpy.data.materials:
    if not m.use_nodes: continue
    for t in [x for x in m.node_tree.nodes if x.type == "VERTEX_COLOR"]:
        for k in list(t.outputs["Color"].links):
            q = k.to_socket; m.node_tree.links.remove(k); q.default_value = (1, 1, 1, 1)
        m.node_tree.nodes.remove(t)
for o in objs:
    while o.data.color_attributes: o.data.color_attributes.remove(o.data.color_attributes[0])
groups = {}; members = {g: [o for o in objs if o["atlas"] == g] for g in ("wall", "desk", "room")}
for g in ("wall", "desk", "room"):
    bpy.ops.object.select_all(action="DESELECT"); mem = members[g]; [o.select_set(True) for o in mem]; bpy.context.view_layer.objects.active = mem[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = g; groups[g] = o
log("joined", {g: len(o.data.polygons) for g, o in groups.items()})
# what can be seen from anywhere the camera goes
E = 1.25; eyes = [(0, 0, E), (.25, 0, E + .05), (0, -.55, E), (0, -.8, 1.4), (0, -1.6, 1.6), (0, -2.6, 1.72), (0, -.25, 1.68), (-.75, -.9, 1.3), (-1.1, -1.15, 1.05), (0, 1.0, 1.34), (-.5, 1.0, 1.55), (-.5, 1.05, 1.0), (.5, 1.0, 1.55), (.5, 1.05, 1.0), (0, .55, 1.25), (-.45, .55, 1.25)]; eyes = [Vector(e) for e in eyes]
V, F, own = [], [], []
for g, o in groups.items():
    b = len(V); V += [v.co.copy() for v in o.data.vertices]; F += [[b + i for i in p.vertices] for p in o.data.polygons]
tree = BVHTree.FromPolygons(V, F); seen = {}
for g, o in groups.items():
    vis = np.zeros(len(o.data.polygons), bool); vs = o.data.vertices
    for p in o.data.polygons:
        c = p.center
        if p.area > .004: vis[p.index] = any((e - c).dot(p.normal) > 0 for e in eyes); continue
        pts = [c] + [vs[i].co.lerp(c, .15) for i in p.vertices]
        for e in eyes:
            if (e - c).dot(p.normal) < -.02 * (e - c).length and g != "desk": continue
            ok = False
            for q in pts:
                d = q - e; L = d.length; hit = tree.ray_cast(e, d / L, L - .0015)
                if hit[0] is None: ok = True; break
            if ok: vis[p.index] = True; break
    seen[g] = vis; log("visible", g, int(vis.sum()), "of", len(vis))
for g, o in groups.items():
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    me = o.data; uv = me.uv_layers.new(name="bake"); me.uv_layers.active = uv; me.uv_layers["UVMap"].active_render = True
    ph = np.empty(len(me.polygons), np.int32); me.attributes["ph"].data.foreach_get("value", ph); src = np.empty(len(me.loops) * 2, np.float32); me.uv_layers["UVMap"].data.foreach_get("uv", src); me.uv_layers["bake"].data.foreach_set("uv", src)
    me.polygons.foreach_set("select", seen[g] & (ph == 0)); bpy.ops.object.mode_set(mode="EDIT"); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.mesh.reveal(select=False)
    bpy.ops.uv.smart_project(angle_limit=D(60), island_margin=0, correct_aspect=False); bpy.ops.object.mode_set(mode="OBJECT"); me.polygons.foreach_set("select", seen[g]); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT")
    uv = me.uv_layers["bake"]; w = me.attributes["wt"].data; buf = np.empty(len(me.loops) * 2, np.float32); uv.data.foreach_get("uv", buf); buf = buf.reshape(-1, 2)
    for p in me.polygons:
        r = slice(p.loop_start, p.loop_start + p.loop_total); buf[r] = buf[r] * w[p.index].value if seen[g][p.index] else 3.0
    uv.data.foreach_set("uv", buf.ravel()); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=2.6 / max(RES, 1024), shape_method="CONCAVE"); bpy.ops.object.mode_set(mode="OBJECT")
    chk = np.empty(len(me.loops) * 2, np.float32); me.uv_layers["bake"].data.foreach_get("uv", chk); chk = chk.reshape(-1, 2); ar = 0; m3 = 0
    for p in me.polygons:
        if seen[g][p.index]: q = chk[p.loop_start:p.loop_start + p.loop_total]; k = abs(np.dot(q[:, 0], np.roll(q[:, 1], 1)) - np.dot(q[:, 1], np.roll(q[:, 0], 1))) / 2; ar += k; m3 += p.area
    log("fill", g, round(float(ar), 3), "m2", round(m3, 2), "px/m", round(math.sqrt(ar / m3) * RES))
    log("unwrapped", g)
# ── baking ─────────────────────────────────────────────────────────────
emit = {m.name: (m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value, m) for m in bpy.data.materials if m.use_nodes and "Principled BSDF" in m.node_tree.nodes}
lights = {o.name: o.data.energy for o in bpy.data.objects if o.type == "LIGHT"}; bg = sc.world.node_tree.nodes["Background"].inputs[1]; bg0 = bg.default_value
scr = [bpy.data.materials[f"screen{i}"] for i in range(1, 6)]
def state(on):
    base = on in ("base", "dark")  # dark: the same night with the lamp switched off
    for n, (e, m) in emit.items(): m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = e if base and not n.startswith("screen") and not (on == "dark" and n == "bulb") else 0
    for n, e in lights.items(): bpy.data.objects[n].data.energy = e * ({"lamp light": 0, "fill": .3}.get(n, 1) if on == "dark" else 1) if base else 0
    bg.default_value = bg0 if base else 0
    for i, m in enumerate(scr):
        b = m.node_tree.nodes["Principled BSDF"]; [m.node_tree.links.remove(k) for k in list(b.inputs["Emission Color"].links)]; b.inputs["Emission Color"].default_value = (.80, .90, 1, 1); b.inputs["Emission Strength"].default_value = 3 if not base and i in {"g1": (0,), "g2": (1, 2), "g3": (3, 4)}[on] else 0
def denoise(im):
    sc.use_nodes = True; t = sc.node_tree; t.nodes.clear(); i = t.nodes.new("CompositorNodeImage"); i.image = im; d = t.nodes.new("CompositorNodeDenoise"); c = t.nodes.new("CompositorNodeComposite"); t.links.new(i.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], c.inputs[0])
    sc.render.resolution_x, sc.render.resolution_y = im.size; sc.render.resolution_percentage = 100; sc.render.image_settings.file_format = "OPEN_EXR"; sc.render.image_settings.color_depth = "32"; f = f"{OUT}/{im.name}.exr"; sc.render.filepath = f
    eng = sc.render.engine; sc.render.use_compositing = True; hid = [o for o in bpy.data.objects if not o.hide_render and o.type in ("MESH", "LIGHT")]; [setattr(o, "hide_render", True) for o in hid]; s0 = sc.cycles.samples; sc.cycles.samples = 1; bpy.ops.render.render(write_still=True); sc.cycles.samples = s0; [setattr(o, "hide_render", False) for o in hid]; sc.use_nodes = False
    r = bpy.data.images.load(f); px = np.empty(im.size[0] * im.size[1] * 4, np.float32); r.pixels.foreach_get(px); bpy.data.images.remove(r); return px.reshape(im.size[1], im.size[0], 4)[..., :3]
def bake(g, layer, res, spp):
    o = groups[g]; state(layer); im = bpy.data.images.new(f"{g}-{layer}", res, res, float_buffer=True, alpha=False); im.colorspace_settings.name = "Linear Rec.709"
    for m in {s.material for s in o.material_slots if s.material}:
        n = m.node_tree.nodes; t = n.get("BAKE") or n.new("ShaderNodeTexImage"); t.name = "BAKE"; t.image = im; n.active = t; [setattr(x, "select", x == t) for x in n]
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.camera = bpy.data.objects["lobby" if g == "room" else "seat"]; sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02
    b = sc.render.bake; b.view_from = "ACTIVE_CAMERA"; b.margin = 6; b.margin_type = "EXTEND"; b.use_pass_direct = b.use_pass_indirect = b.use_pass_diffuse = b.use_pass_glossy = b.use_pass_transmission = b.use_pass_emit = True
    bpy.ops.object.bake(type="COMBINED", uv_layer="bake", use_clear=True); L = np.clip(denoise(im), 0, 60); log("baked", g, layer, "mean", round(float(L.mean()), 4), "p99", round(float(np.percentile(L, 99)), 3)); bpy.data.images.remove(im); return L
def save(name, rgb):  # L/(1+L), gamma 2.2: keeps the dark end smooth in eight bits
    h, w, _ = rgb.shape; c = (rgb / (1 + rgb)) ** (1 / 2.2); im = bpy.data.images.new(name, w, h, alpha=False); im.colorspace_settings.name = "Non-Color"; im.pixels.foreach_set(np.concatenate([c, np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel()); im.filepath_raw = f"{OUT}/{name}.png"; im.file_format = "PNG"; im.save()
lum = np.array([.2126, .7152, .0722], np.float32)
only = a[2].split(",") if len(a) > 2 else list(groups)
for g in only:
    big = 2 if g == "desk" else 1; save(f"{g}-dark", bake(g, "dark", RES * big // 2, SPP)); save(f"{g}", bake(g, "base", RES * big, SPP * 3 // (2 + big))); save(f"{g}-glow", np.stack([bake(g, k, RES // 2, SPP) @ lum for k in ("g1", "g2", "g3")], -1) * 8)
# ── export ─────────────────────────────────────────────────────────────
for g, o in groups.items():
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not seen[g][f.index]], context="FACES"); bm.to_mesh(me); bm.free()
    me.uv_layers.remove(me.uv_layers["UVMap"]); m = bpy.data.materials.new(g); me.materials.clear(); me.materials.append(m)
for name, k in NODES.items():
    o = groups["wall" if name in ("Mask", "Egg") else "desk"]; nid = np.empty(len(o.data.polygons), np.int32); o.data.attributes["node"].data.foreach_get("value", nid)
    c = o.copy(); c.data = o.data.copy(); c.name = name; col.objects.link(c); bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if nid[f.index] != k], context="FACES"); mw = reels["Reel-1" if k == 1 else "Reel1"] if k < 3 else Matrix(); bm.transform(mw.inverted()); bm.to_mesh(c.data); bm.free(); c.matrix_world = mw; groups[name] = c
for g in ("wall", "desk"):
    o = groups[g]; nid = np.empty(len(o.data.polygons), np.int32); o.data.attributes["node"].data.foreach_get("value", nid)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if nid[f.index]], context="FACES"); bm.to_mesh(o.data); bm.free()
bpy.ops.object.select_all(action="DESELECT"); [r for r in [bpy.data.objects[x] for x in reels] if setattr(r, "name", "old" + r.name)]
for x in list(groups.values()) + [bpy.data.objects[n] for n in ("City", "Screen1", "Screen2", "Screen3", "Screen4", "Screen5", "ScreenT")]:
    for at in [q.name for q in x.data.attributes if q.name in ("oco", "node", "wt", "ph")]: x.data.attributes.remove(x.data.attributes[at])
    x.select_set(True)
    if x.name[0] in "CS": x.data.materials.clear()
bpy.ops.export_scene.gltf(filepath=f"{OUT}/room.glb", export_format="GLB", use_selection=True, export_normals=False, export_tangents=False, export_materials="PLACEHOLDER", export_yup=True, export_apply=False, export_animations=False, export_attributes=False)
log("exported", {k: len(v.data.polygons) for k, v in groups.items()})
