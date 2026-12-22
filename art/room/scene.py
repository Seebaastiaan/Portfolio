"""Builds the interview room. Seat eye at (0, 0, 1.25), forward is +Y, metres.

    blender -b --factory-startup -P scene.py
"""
import bpy, bmesh, math, json, os, random
from mathutils import Vector, Matrix, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = f"{HERE}/work"
PH, TX, POSTERS = f"{WORK}/ph/m", f"{HERE}/textures", f"{HERE}/../../public/room/clips"
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
INK, PAPER, RED = (0.0110, 0.0242, 0.3278), (0.8963, 0.8963, 0.8550), (0.7605, 0.0529, 0.0242)
D = math.radians

# ── materials ──────────────────────────────────────────────────────────
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]
def img(path, data=False):
    i = bpy.data.images.load(path, check_existing=True)
    if data: i.colorspace_settings.name = "Non-Color"
    return i
def plain(name, color, rough=.5, metal=0., wear=.25, scale=9., coat=0.):
    m, n, l, b = nodes(name)
    b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = coat
    t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 6
    tc = n.new("ShaderNodeTexCoord"); l.new(tc.outputs["Object"], t.inputs["Vector"])
    r = n.new("ShaderNodeMapRange"); r.inputs[3].default_value = rough * (1 - wear); r.inputs[4].default_value = min(1, rough * (1 + wear))
    l.new(t.outputs["Fac"], r.inputs[0]); l.new(r.outputs[0], b.inputs["Roughness"])
    mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs[6].default_value = (*[c * (1 - wear * .6) for c in color], 1); mix.inputs[7].default_value = (*[min(1, c * (1 + wear * .4)) for c in color], 1)
    l.new(t.outputs["Fac"], mix.inputs[0]); l.new(mix.outputs[2], b.inputs["Base Color"])
    return m
def textured(name, id, scale=1., tint=(1, 1, 1), gain=1., bump=1., rough=1., two_tone=None):
    m, n, l, b = nodes(name)
    tc = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (scale,) * 3; l.new(tc.outputs["Object"], mp.inputs[0])
    def tex(k, data):
        t = n.new("ShaderNodeTexImage"); t.image = img(f"{WORK}/ph/t/{id}/{k}.jpg", data); t.projection = "BOX"; t.projection_blend = .15; l.new(mp.outputs[0], t.inputs[0]); return t
    c = tex("col", False); mul = n.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1
    l.new(c.outputs[0], mul.inputs[6]); mul.inputs[7].default_value = (*[t * gain for t in tint], 1)
    if two_tone:
        low, high, z = two_tone
        sx = n.new("ShaderNodeSeparateXYZ"); g = n.new("ShaderNodeNewGeometry"); l.new(g.outputs["Position"], sx.inputs[0])
        ns = n.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 3; l.new(g.outputs["Position"], ns.inputs["Vector"])
        ad = n.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = .012; l.new(ns.outputs["Fac"], ad.inputs[0]); l.new(sx.outputs[2], ad.inputs[2])
        gt = n.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = z; l.new(ad.outputs[0], gt.inputs[0])
        mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[6].default_value = (*low, 1); mx.inputs[7].default_value = (*high, 1); l.new(gt.outputs[0], mx.inputs[0]); l.new(mx.outputs[2], mul.inputs[7])
    l.new(mul.outputs[2], b.inputs["Base Color"])
    r = tex("rough", True); rm = n.new("ShaderNodeMath"); rm.operation = "MULTIPLY"; rm.inputs[1].default_value = rough; l.new(r.outputs[0], rm.inputs[0]); l.new(rm.outputs[0], b.inputs["Roughness"])
    bw = n.new("ShaderNodeBump"); bw.inputs["Strength"].default_value = .35 * bump; bw.inputs["Distance"].default_value = .01; l.new(c.outputs[0], bw.inputs["Height"]); l.new(bw.outputs[0], b.inputs["Normal"])
    return m
def picture(name, path, rough=.6, emit=0., tint=None):
    m, n, l, b = nodes(name); t = n.new("ShaderNodeTexImage"); t.image = img(path); t.extension = "EXTEND"; l.new(t.outputs[0], b.inputs["Base Color"])
    if tint: x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*tint, 1); l.new(t.outputs[0], x.inputs[6]); l.new(x.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if emit: l.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    return m
def glow(name, color, strength):
    m, n, l, b = nodes(name); b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = strength; b.inputs["Base Color"].default_value = (0, 0, 0, 1); return m

steel = plain("steel", (.030, .034, .045), .42, .6); black = plain("rubber", (.008, .008, .010), .55); alu = plain("aluminium", (.62, .62, .60), .30, 1., .35, 30)
chrome = plain("chrome", (.75, .75, .75), .10, 1., .2); cream = plain("cream", (.70, .62, .46), .40); red = plain("red paint", RED, .35); ink = plain("ink paint", INK, .38); paper = plain("paper paint", PAPER, .6)
walnut = textured("walnut", "wood_table_worn", 1.6, gain=1.1, rough=.8); plank = textured("plank", "wood_table_worn", 1.1, gain=1.9, rough=.9); crate_wood = textured("crate wood", "weathered_planks", 2.4, (1.5, 1.15, .8), 2.4)
wall = textured("wall", "painted_plaster_wall", .55, bump=1.4, two_tone=((.045, .085, .62), (1.05, .98, .80), 1.32))
ceil = textured("ceiling", "painted_plaster_wall", .5, (.8, .78, .7)); floor = textured("floor", "floor_tiles_06", .62, (1, .97, .9), 1.05, rough=.62)

# ── geometry helpers ───────────────────────────────────────────────────
def put(o, atlas, loc=None, rot=None, scale=None, parent=None, weight=1.):
    if o.name not in col.objects: col.objects.link(o)
    if loc is not None: o.location = loc
    if rot is not None: o.rotation_euler = rot
    if scale is not None: o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if parent: o.parent = parent
    o["atlas"], o["weight"] = atlas, weight; return o
def box(name, size, loc, m, atlas, bevel=.003, rot=(0, 0, 0), parent=None, weight=1.):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * .45), segments=2, affect="EDGES", profile=.6)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    return put(bpy.data.objects.new(name, me), atlas, loc, rot, parent=parent, weight=weight)
def cyl(name, r, h, loc, m, atlas, seg=32, r2=None, bevel=.0015, rot=(0, 0, 0), parent=None, weight=1.):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .8], offset=bevel, segments=2, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m); [setattr(p, "use_smooth", len(p.vertices) == 4) for p in me.polygons]
    return put(bpy.data.objects.new(name, me), atlas, loc, rot, parent=parent, weight=weight)
def card(name, w, h, loc, rot, m, atlas, parent=None, uv=(0, 0, 1, 1), weight=1., cuts=1, curl=0.):
    """A picture lying in local XY, top edge towards +Y."""
    bm = bmesh.new(); L = bm.loops.layers.uv.new("UVMap"); g = [[bm.verts.new(((i / cuts - .5) * w, (j / cuts - .5) * h, curl * ((i / cuts - .5) ** 2 + max(0, j / cuts - .6) ** 2 * 3))) for i in range(cuts + 1)] for j in range(cuts + 1)]
    for j in range(cuts):
        for i in range(cuts):
            f = bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
            for lp, (a, b_) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[L].uv = (uv[0] + (uv[2] - uv[0]) * a / cuts, uv[1] + (uv[3] - uv[1]) * b_ / cuts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    return put(bpy.data.objects.new(name, me), atlas, loc, rot, parent=parent, weight=weight)
def empty(name, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); col.objects.link(o); o.location, o.rotation_euler = loc, rot; return o
def cable(name, pts, r=.004, m=black, atlas="wall"):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.resolution_u = 5; sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for p, v in zip(sp.points, pts): p.co = (*v, 1)
    cu.materials.append(m); o = bpy.data.objects.new(name, cu); col.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return put(bpy.data.objects.new(name, me), atlas, weight=.6)
def model(id, only=None, faces=None):
    """A Poly Haven model, joined into one object at the origin."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{PH}/{id}/{id}.gltf"); new = [o for o in bpy.data.objects if o not in before]
    keep = [o for o in new if o.type == "MESH" and (only is None or only(o.name))]
    for o in new:
        if o not in keep: 
            if o.type != "MESH": continue
            bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in keep: o.select_set(True)
    bpy.context.view_layer.objects.active = keep[0]; bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(keep) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if faces and len(o.data.polygons) > faces: md = o.modifiers.new("d", "DECIMATE"); md.ratio = faces / len(o.data.polygons); bpy.ops.object.modifier_apply(modifier="d")
    o["ph"] = True; o.rotation_mode = "XYZ"
    return o
def retint(o, tint, sat=1., val=1., suffix=""):
    for s in o.material_slots:
        m = s.material.copy(); m.name = s.material.name + suffix; s.material = m; n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == "BSDF_PRINCIPLED"); i = b.inputs["Base Color"]
        if not i.links: continue
        h = n.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = sat; h.inputs["Value"].default_value = val; mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*tint, 1)
        l.new(i.links[0].from_socket, h.inputs["Color"]); l.new(h.outputs[0], mx.inputs[6]); l.new(mx.outputs[2], i)
def twin(o, name):
    c = o.copy(); c.data = o.data.copy(); c.name = name; col.objects.link(c); return c

# ── the shell ──────────────────────────────────────────────────────────
X, Y0, Y1, H = 2.4, -3.2, 2.95, 2.65
box("floor", (2 * X, Y1 - Y0, .1), (0, (Y0 + Y1) / 2, -.05), floor, "room", 0)
box("ceiling", (2 * X, Y1 - Y0, .1), (0, (Y0 + Y1) / 2, H + .05), ceil, "room", 0, weight=.45)
for s in (-1, 1): box(f"side{s}", (.1, Y1 - Y0, H), (s * (X + .05), (Y0 + Y1) / 2, H / 2), wall, "room", 0)
box("back", (2 * X, .1, H), (0, Y0 - .05, H / 2), wall, "room", 0, weight=.5)
W0, W1, Z0, Z1 = .02, 2.02, 1.58, 2.40       # the window, in the far wall
for n, x0, x1, z0, z1 in (("l", -X, W0, 0, H), ("r", W1, X, 0, H), ("b", W0, W1, 0, Z0), ("t", W0, W1, Z1, H)):
    box(f"far {n}", (x1 - x0, .14, z1 - z0), ((x0 + x1) / 2, Y1 + .07, (z0 + z1) / 2), wall, "room", 0)
frame = plain("window frame", (.035, .055, .060), .4, .3)
for i in range(7): x = W0 + (W1 - W0) * i / 6; box(f"mullion{i}", (.026, .04, Z1 - Z0), (x, Y1 + .03, (Z0 + Z1) / 2), frame, "room", .004, weight=1.6)
for z in (Z0 + .012, Z0 + (Z1 - Z0) * .64, Z1 - .012): box(f"rail{z:.2f}", (W1 - W0, .04, .026), ((W0 + W1) / 2, Y1 + .03, z), frame, "room", .004, weight=1.6)
box("sill", (W1 - W0 + .1, .16, .03), ((W0 + W1) / 2, Y1 - .03, Z0 - .015), paper, "room", .005, weight=1.4)
city = card("City", 6.4, 3.2, (2.3, 7, 2.95), (D(90), 0, 0), picture("city", f"{TX}/city.png", 1, 1.6), None); city.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].links and city.data.materials[0].node_tree.links.remove(city.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].links[0])
city.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)
for s in (-1, 1): box(f"skirt{s}", (.015, Y1 - Y0, .09), (s * (X - .007), (Y0 + Y1) / 2, .045), steel, "room", .003, weight=.6)
box("skirt far", (2 * X, .015, .09), (0, Y1 - .007, .045), steel, "room", .003, weight=.6)
# pinned drawings
card("rail map", 1.20, .859, (-X + .012, 2.12, 1.66), (D(90), 0, D(90)), picture("railmap", f"{TX}/railmap.png", .7), "room", cuts=6, curl=.02, weight=1.5)
card("sheet", .62, .877, (X - .012, .75, 1.62), (D(90), 0, D(-90)), picture("sheet", f"{TX}/sheet.png", .7), "room", cuts=6, curl=.02, weight=1.3)
# light switch and conduit
box("switch", (.012, .075, .115), (X - .006, -.55, 1.22), cream, "room", .003); cyl("conduit", .011, 1.42, (X - .012, -.55, 1.94), steel, "room", 10, weight=.6)

# ── racks and televisions ──────────────────────────────────────────────
R, SIDE = 2.1, D(26)
deps = lambda: bpy.context.evaluated_depsgraph_get()
def glass(o, x0, x1, z0, z1, nx=22, ny=16, inset=.0025):
    """Sample the tube of a television facing −Y, so our screen sits on it."""
    deps(); pts = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, z = x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / ny; hit, p, *_ = o.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0))); pts.append(Vector((x, (p.y if hit else 0) - inset, z)))
    return pts, nx, ny
tv1 = model("Television_01"); tv2 = model("television_02"); logo = {}
G1, G2 = glass(tv1, -.258, .127, .116, .400), glass(tv2, -.157, .155, .139, .377)
screens = []
def television(n, src, G, scale, angle, shelf, yaw, tint, sat, val, plate):
    o = twin(src, f"TV{n}"); retint(o, tint, sat, val, str(n)); pts, nx, ny = G; mid = sum(pts, Vector()) / len(pts); th = -angle + yaw
    rot = Matrix.Rotation(th, 4, "Z"); target = Vector((math.sin(angle) * R, math.cos(angle) * R, 0)); loc = target - rot @ Vector((mid.x, mid.y, 0)) * scale; loc.z = shelf
    put(o, "wall", loc, (0, 0, th), scale, weight=1.25 if n > 1 else 1.4)
    me = bpy.data.meshes.new(f"Screen{n}"); f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    me.from_pydata([p for p in pts], [], f); uv = me.uv_layers.new(name="UVMap")
    for lp in me.loops: i, j = lp.vertex_index % (nx + 1), lp.vertex_index // (nx + 1); uv.data[lp.index].uv = (i / nx, j / ny)
    [setattr(p, "use_smooth", True) for p in me.polygons]
    me.materials.append(picture(f"screen{n}", f"{POSTERS}/{['stuffplus','railsense','diskfull','luchador','uxersii'][n-1]}.jpg", 1, 2.6)); s = put(bpy.data.objects.new(f"Screen{n}", me), None, loc, (0, 0, th), scale)
    b = me.materials[0].node_tree.nodes["Principled BSDF"]; me.materials[0].node_tree.links.remove(b.inputs["Base Color"].links[0]); b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    c = loc + rot @ mid * scale; w = (max(p.x for p in pts) - min(p.x for p in pts)) * scale; h = (max(p.z for p in pts) - min(p.z for p in pts)) * scale
    screens.append(dict(x=c.x, y=c.z, z=-c.y, yaw=-th, width=w, height=h))
    px, pz, pw, ph = plate; hit, p, *_ = o.ray_cast(Vector((px, -2, pz)), Vector((0, 1, 0)))
    card(f"plate{n}", pw, ph, loc + rot @ Vector((px, p.y - .0015, pz)) * scale, (D(90), 0, th), M_plates, "wall", uv=((n - 1) / 5 + .0, 0, n / 5, 1), weight=2.4).scale = (scale,) * 3
    return o, loc, th
M_plates = picture("plates", f"{TX}/plates.png", .45)
P1, P2 = (.2115, .4155, .128, .033), (-.118, .097, .124, .031)
TV = [television(1, tv2, G2, 1.85, 0, .86, 0, (1, 1, 1), 1, 1.15, P2), television(2, tv1, G1, 1.15, -SIDE, 1.27, D(1.5), (1.05, .92, .70), .9, 1.7, P1), television(3, tv1, G1, 1.15, -SIDE, .70, D(-2), (1, 1, 1), 1, 1.1, P1),
      television(4, tv1, G1, 1.15, SIDE, 1.27, D(-2.5), (1, .97, .92), 1, .95, P1), television(5, tv1, G1, 1.15, SIDE, .70, D(1), (.45, .62, 1.35), .7, 1.5, P1)]
for o in (tv1, tv2): bpy.data.objects.remove(o)
def rack(name, loc, th, w, d, boards, top):
    e = empty(name, (loc.x, loc.y, 0), (0, 0, th)); yb = .03
    for z in boards:
        box(f"{name} board{z}", (w, d, .026), (0, yb, z - .013), plank, "wall", .003, parent=e)
        for s in (-1, 1): box(f"{name} lip{z}{s}", (w + .01, .004, .036), (0, yb + s * (d / 2 + .003), z - .018), steel, "wall", .001, parent=e, weight=.8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(f"{name} post{sx}{sy}", (.034, .004, top), (sx * (w / 2 - .012), yb + sy * (d / 2 + .006), top / 2), steel, "wall", .001, parent=e, weight=.8); box(f"{name} flange{sx}{sy}", (.004, .034, top), (sx * (w / 2 + .004), yb + sy * (d / 2 - .010), top / 2), steel, "wall", .001, parent=e, weight=.8)
side = [(TV[1][1] + TV[2][1]) / 2, (TV[3][1] + TV[4][1]) / 2]
rack("rack l", side[0], SIDE, .80, .50, (.24, .70, 1.27), 1.285); rack("rack r", side[1], -SIDE, .80, .50, (.24, .70, 1.27), 1.285); rack("rack c", TV[0][1], 0, .84, .60, (.24, .86), .875)
for n, (o, loc, th) in enumerate(TV):
    b = loc + Matrix.Rotation(th, 3, "Z") @ Vector((.1, .30, 0)); z = loc.z + .12
    cable(f"cable{n}", [(b.x, b.y - .06, z), (b.x + .02, b.y + .10, z - .02), (b.x + .05, b.y + .13, z - .3), (b.x - .06, b.y + .10, .3), (b.x - .1, b.y + .12, .02), (b.x * .6, 2.6, .012), (.25 * (n - 2), 2.75, .012)])
cable("loose", [(-.62, 1.75, .86), (-.60, 1.62, .55), (-.50, 1.66, .20), (-.38, 1.72, .02), (-.1, 1.9, .012)], .0045)

# mask on its stand, over the middle television
def mask(loc, rot):
    e = empty("mask", loc, rot); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=36, radius=1); L = bm.loops.layers.uv.new("UVMap")
    for v in bm.verts:
        x, y, z = v.co; f = max(0, -y); w = .098 * (1 - .20 * max(0, -z) ** 1.6 + .02 * z)
        dy = 0
        for s in (-1, 1): dy += .012 * math.exp(-(((x - s * .36) / .22) ** 2 + ((z - .16) / .15) ** 2)) * f          # eye sockets
        dy -= .024 * math.exp(-((x / .13) ** 2 + ((z + .13) / .22) ** 2)) * f; dy -= .008 * math.exp(-((x / .5) ** 2 + ((z - .36) / .10) ** 2)) * f; dy += .008 * math.exp(-((x / .30) ** 2 + ((z + .48) / .08) ** 2)) * f; dy -= .010 * math.exp(-((x / .25) ** 2 + ((z + .74) / .16) ** 2)) * f
        v.co = (x * w, y * .108 + dy, z * .132)
    for fc in bm.faces:
        fc.smooth = True
        for lp in fc.loops: c = lp.vert.co; lp[L].uv = (.5 + c.x / .205, .5 + c.z / .27)
    me = bpy.data.meshes.new("mask"); bm.to_mesh(me); bm.free(); m = picture("mask", f"{TX}/mask.png", .33); m.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = .4; me.materials.append(m)
    k = put(bpy.data.objects.new("mask", me), "wall", (0, 0, .155), parent=e, weight=2.); k["node"] = "Mask"; cyl("stand neck", .030, .05, (0, .01, .025), walnut, "wall", parent=e); cyl("stand foot", .07, .014, (0, .01, .007), walnut, "wall", parent=e)
t = TV[0][1]; mask((t.x + .02, t.y + .12, .86 + .411 * 1.85 - .004), (D(-4), 0, D(6)))

# the egg from Steal a Luchador!, on a ring so it does not roll away
def egg(loc):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1); L = bm.loops.layers.uv.new("UVMap")
    for fc in bm.faces:
        fc.smooth = True; us = [math.atan2(v.co.x, -v.co.y) / (2 * math.pi) + .5 for v in fc.verts if abs(v.co.z) < .999]; ref = us[0]
        for lp in fc.loops:
            p = lp.vert.co; u_ = sum(us) / len(us) if abs(p.z) > .999 else math.atan2(p.x, -p.y) / (2 * math.pi) + .5; lp[L].uv = (u_ + round(ref - u_), .5 + p.z / 2)
    for v in bm.verts: x, y, z = v.co; w = .058 * (1 - .16 * z); v.co = (x * w, y * w, z * .078)
    me = bpy.data.meshes.new("egg"); bm.to_mesh(me); bm.free(); m = picture("egg", f"{TX}/egg.png", .22, .25); me.materials.append(m)
    o = put(bpy.data.objects.new("egg", me), "wall", loc + Vector((0, 0, .086)), (D(5), D(-7), D(-20)), weight=2.2); o["node"] = "Egg"
    cyl("egg ring", .034, .016, loc + Vector((0, 0, .008)), walnut, "wall", 28, weight=1.4)
t = TV[3][1]; egg(Vector((t.x + .02, t.y + .02, 1.27 + .455 * 1.15)))

# ── the desk ───────────────────────────────────────────────────────────
DT = .725; desk = put(model("metal_office_desk"), "desk", (0, .92, 0), scale=.92); 
chair = put(model("SchoolChair_01"), "desk", (.02, -.16, 0), (0, 0, D(180)), .88, weight=.55)
def flat(x, y, a, z=0): return (x, y, DT + z), (0, 0, D(a))
# folder
l, r_ = flat(-.02, .93, 4, .0015); e = empty("folder", l, r_); folder_m = picture("folder", f"{TX}/folder.png", .62, tint=(.74, .62, .43))
box("folder back", (.250, .335, .003), (0, 0, .0015), folder_m, "desk", 0, parent=e); [box(f"leaf{i}", (.232, .318, .0008), (.004 * (i - 1), .002 * i, .004 + i * .0014), paper, "desk", 0, rot=(0, 0, D(1.2 * (i - 1))), parent=e) for i in range(3)]
card("folder front", .250, .342, (0, 0, .0105), (D(.6), 0, 0), folder_m, "desk", parent=e, cuts=8, curl=.05, weight=2.6)
# clipboard
l, r_ = flat(.33, .88, -11, .003); e = empty("clip", l, r_); c = put(model("clipboard", faces=2600), "desk", (0, 0, 0), (0, 0, D(180)), parent=e, weight=1.2); card("form", .200, .272, (0, -.012, .0052), (0, 0, 0), picture("form", f"{TX}/clipboard.png", .75, tint=(.8, .79, .76)), "desk", parent=e, cuts=4, curl=.015, weight=2.4)
pen = put(model("stationery_supplies", lambda n: n.endswith("pencil_used")), "desk", (.40, .835, DT + .066 + .012), (0, 0, D(58)), weight=1.5)
# baseball, disk
ball = put(model("baseball_01", faces=1800), "desk", (.165, 1.105, DT + .048), (D(40), D(20), D(65)), 1.28, weight=2.2); ball["node"] = "Ball"
def disk(loc, rot):
    e = empty("disk", loc, rot); s = 1.45; e.scale = (s,) * 3
    box("disk body", (.102, .147, .018), (0, 0, .009), alu, "desk", .004, parent=e, weight=1.6); box("disk well", (.090, .128, .002), (0, .004, .0181), black, "desk", .001, parent=e, weight=1.4)
    cyl("platter", .0445, .0016, (0, .022, .0212), chrome, "desk", 48, bevel=0, parent=e, weight=2); cyl("hub", .013, .005, (0, .022, .0225), alu, "desk", 24, parent=e, weight=1.6)
    for i in range(6): a = i * math.pi / 3; cyl(f"screw{i}", .0014, .001, (math.cos(a) * .009, .022 + math.sin(a) * .009, .0254), steel, "desk", 8, bevel=0, parent=e)
    box("arm", (.0065, .062, .0022), (-.020, -.012, .0245), alu, "desk", .0008, rot=(0, 0, D(-24)), parent=e, weight=1.6); cyl("pivot", .011, .008, (-.032, -.040, .022), alu, "desk", 20, parent=e, weight=1.6); box("magnet", (.036, .022, .007), (-.026, -.054, .0215), steel, "desk", .002, parent=e)
    card("disk label", .050, .033, (.022, -.052, .0225), (0, 0, 0), picture("disk label", f"{TX}/hdd.png", .5), "desk", parent=e, weight=2)
disk(*flat(-.285, .80, 16))
# crate of fruit
def crate(loc, rot):
    e = empty("crate", loc, rot); w, d, h = .36, .25, .135
    box("crate base", (w, d, .008), (0, 0, .006), crate_wood, "desk", .001, parent=e)
    for sx in (-1, 1):
        for sy in (-1, 1): box(f"crate post{sx}{sy}", (.020, .020, h + .012), (sx * (w / 2 - .012), sy * (d / 2 - .012), h / 2 + .006), crate_wood, "desk", .002, parent=e)
    for z in (.034, .092):
        for s in (-1, 1): box(f"slat y{z}{s}", (w, .008, .046), (0, s * d / 2, z), crate_wood, "desk", .002, rot=(0, D(random.uniform(-.7, .7)), 0), parent=e, weight=1.2); box(f"slat x{z}{s}", (.008, d, .046), (s * w / 2, 0, z), crate_wood, "desk", .002, parent=e, weight=1.2)
    A, Li, Le, Av = (model(i, faces=f) for i, f in (("food_apple_01", 1100), ("food_lime_01", 700), ("lemon", 700), ("food_avocado_01", 900)))
    k = 0
    for src, sc_, x, y, z, r in ((A, 1, -.11, .055, .075, 20), (A, 1, -.02, -.06, .078, 140), (A, 1.02, .085, .05, .080, 250), (Li, 1.05, .02, .05, .092, 40), (Li, 1.05, -.11, -.055, .083, 100), (Le, 1.05, .11, -.055, .125, 70), (Le, 1, -.045, .012, .135, 160), (Av, .9, .045, -.02, .10, 30), (A, 1, -.06, .06, .115, 300), (A, .96, .13, .015, .095, 80)):
        o = twin(src, f"fruit{k}"); o.rotation_mode = "XYZ"; tilt = random.uniform(-.5, .5) if src is not Av else 1.35; put(o, "desk", (x, y, z), (tilt, random.uniform(-.4, .4), D(r)), sc_, parent=e, weight=1.5); k += 1
    for o in (A, Li, Le, Av): bpy.data.objects.remove(o)
crate(*flat(.68, 1.10, -17))
# reel recorder
def recorder(loc, rot):
    e = empty("recorder", loc, rot); t = empty("deck", (0, 0, .062), (D(13), 0, 0)); t.parent = e; w, d = .43, .33
    box("rec body", (w, d, .085), (0, 0, -.028), steel, "desk", .006, parent=t); [box(f"rec cheek{s}", (.016, d + .012, .104), (s * (w / 2 + .008), 0, -.022), walnut, "desk", .004, parent=t, weight=1.3) for s in (-1, 1)]
    box("rec foot", (w - .04, .03, .05), (0, .13, -.085), black, "desk", .004, parent=t); box("rec plate", (w - .010, d - .012, .004), (0, 0, .0165), alu, "desk", .001, parent=t, weight=1.3)
    for s in (-1, 1):
        reel = empty(f"Reel{s}", (s * .101, .062, .0185)); reel.parent = t; k = f"reel{'L' if s < 0 else 'R'}"
        def part(o): o["node"] = f"Reel{'L' if s < 0 else 'R'}"; return o
        part(cyl(f"{k} pack", .066 if s < 0 else .048, .007, (0, 0, .0065), plain("tape", (.035, .016, .010), .28), "desk", 40, bevel=.0005, parent=reel, weight=1.5))
        bm = bmesh.new(); N = 60
        def ring(r0, r1, z):
            vs = [[bm.verts.new((r * math.cos(i / N * 2 * math.pi), r * math.sin(i / N * 2 * math.pi), z)) for i in range(N)] for r in (r0, r1)]; [bm.faces.new((vs[0][i], vs[1][i], vs[1][(i + 1) % N], vs[0][(i + 1) % N])) for i in range(N)]
        ring(.073, .088, .0112); ring(.0001, .026, .0112)
        for q in range(3):
            a = q * 2 * math.pi / 3; ds = [bm.verts.new((r * math.cos(a + u / r), r * math.sin(a + u / r), .0112)) for r, u in ((.024, -.010), (.075, -.013), (.075, .013), (.024, .010))]; bm.faces.new(ds)
        me = bpy.data.meshes.new(f"{k} flange"); bm.to_mesh(me); bm.free(); me.materials.append(alu); fl = part(put(bpy.data.objects.new(f"{k} flange", me), "desk", parent=reel, weight=1.8)); 
        part(cyl(f"{k} cap", .0095, .012, (0, 0, .013), chrome, "desk", 6, parent=reel, weight=1.6))
    box("heads", (.128, .042, .026), (0, -.062, .030), alu, "desk", .004, parent=t, weight=1.4); box("heads slot", (.110, .003, .010), (0, -.0835, .030), black, "desk", .0005, parent=t)
    for s in (-1, 1): cyl(f"roller{s}", .008, .020, (s * .088, -.040, .028), chrome, "desk", 16, parent=t, weight=1.3)
    cable("tape run", [Vector((-.165, .062, .025)), Vector((-.100, -.030, .025)), Vector((-.090, -.050, .025)), Vector((0, -.048, .025)), Vector((.090, -.050, .025)), Vector((.100, -.030, .025)), Vector((.147, .062, .025))], .0012, black, "desk").parent = t
    for i in range(6): box(f"key{i}", (.026, .034, .014), (-.165 + .031 * i, -.128, .024), red if i == 0 else cream, "desk", .003, rot=(D(-6), 0, 0), parent=t, weight=1.6)
    card("vu l", .060, .030, (.090, -.126, .0192), (0, 0, 0), picture("vu", f"{TX}/vu.png", .4, 1.6), "desk", parent=t, weight=2.2); card("vu r", .060, .030, (.160, -.126, .0192), (0, 0, 0), bpy.data.materials["vu"], "desk", parent=t, weight=2.2)
    for x in (.075, .115, .155, .190): cyl(f"knob{x}", .0095, .012, (x, -.092, .024), black, "desk", 20, parent=t, weight=1.3)
recorder(*flat(-.61, 1.02, 24))
# lamp, bent low so it never covers a screen
lamp = model("desk_lamp_arm_01"); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.separate(type="LOOSE"); bpy.ops.object.mode_set(mode="OBJECT"); parts = [o for o in bpy.context.selected_objects]
A, B, C = Vector((0, -.015, .035)), Vector((0, -.30, .387)), Vector((0, .085, .71)); about = lambda p, a: Matrix.Translation(p) @ Matrix.Rotation(D(a), 4, "X") @ Matrix.Translation(-p); turn = about(B, -43); nod = turn @ about(C, 24)
def dist(p, a, b): ab = b - a; k = max(0, min(1, (p - a).dot(ab) / ab.dot(ab))); return (a + ab * k - p).length
for o in parts:
    c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices); c.x = 0
    if c.y > .07: o.data.transform(nod)
    elif dist(c, B, C) < dist(c, A, B): o.data.transform(turn)
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in parts]; bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); lamp = bpy.context.view_layer.objects.active; lamp.name = "lamp"
md = lamp.modifiers.new("d", "DECIMATE"); md.ratio = .5; bpy.ops.object.modifier_apply(modifier="d")
retint(lamp, (1.0, .42, .55), 1.05, 1.0, "red"); put(lamp, "desk", (.27, 1.325, DT + .002), (0, 0, D(153)), .95, weight=1.1); deps()
bulb_i = [i for i, s in enumerate(lamp.material_slots) if "light" in s.material.name][0]; ps = [lamp.matrix_world @ p.center for p in lamp.data.polygons if p.material_index == bulb_i]; bulb = sum(ps, Vector()) / len(ps)
lamp.material_slots[bulb_i].material = glow("bulb", (1, .66, .34), 26)
# on the floor
put(model("cardboard_box_01", faces=1800), "room", (1.95, 2.35, 0), (0, 0, D(24)), 1.25); put(model("cardboard_box_01", faces=1500), "room", (-1.98, 2.45, 0), (0, 0, D(-70)), 1.1); put(model("metal_toolbox", faces=3600), "room", (1.02, 1.72, .24), (0, 0, D(-20)), .95, weight=1.1)

# ── behind the chair: the terminal ─────────────────────────────────────
TA = D(135); tb = put(model("small_wooden_table_01"), "room", (-1.45, -1.60, 0), (0, 0, TA), (1.2, 1.2, 1.28), weight=1.1); lt = Vector((-1.42, -1.57, .533 * 1.28)); LS = .74
lap = put(model("classic_laptop", lambda n: not n.endswith("stand"), 9000), "room", lt, (0, 0, TA), LS, weight=4.5)
lx = [i for i, s in enumerate(lap.material_slots) if s.material.name.startswith("classic_laptop_screen")][0]; lap.material_slots[lx].material = black
tpts = [Vector((x, p.y - .002 if hit else .19, z)) for z in (.150, .508) for x in (-.222, .222) for hit, p, *_ in [lap.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))]]
me = bpy.data.meshes.new("ScreenT"); me.from_pydata(tpts, [], [(0, 1, 3, 2)]); u = me.uv_layers.new(name="UVMap"); [setattr(u.data[i], "uv", q) for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]; me.materials.append(glow("terminal", (.10, .17, .85), 7)); st = put(bpy.data.objects.new("ScreenT", me), None, lt, (0, 0, TA), LS)
rt = Matrix.Rotation(TA, 4, "Z"); c = lt + rt @ (sum(tpts, Vector()) / 4) * LS; terminal = dict(x=c.x, y=c.z, z=-c.y, yaw=-TA, width=.444 * LS, height=.358 * LS)
cable("terminal cable", [(-1.62, -1.75, .70), (-1.75, -1.86, .5), (-1.80, -1.9, .1), (-1.95, -1.7, .012), (-2.3, -1.2, .012)], atlas="room")

for i, (x, y, z, a, side_) in enumerate(((-X + .012, -1.35, 1.62, 3, 0), (-X + .012, -2.0, 1.55, -5, 0), (-1.75, Y0 + .012, 1.60, -3, 1), (-1.25, Y0 + .012, 1.72, 4, 1))):
    card(f"note{i}", .30, .42, (x, y, z), (D(90), D(a), D(90) if not side_ else D(180)), (bpy.data.materials["sheet"], bpy.data.materials["form"], bpy.data.materials["form"], bpy.data.materials["sheet"])[i], "room", cuts=4, curl=.03, weight=1.2)
put(twin(bpy.data.objects["cardboard_box_01"], "box stack"), "room", (-2.02, -2.55, 0), (0, 0, D(12)), 1.25, weight=.8); put(twin(bpy.data.objects["cardboard_box_01"], "box stack 2"), "room", (-2.00, -2.55, .40), (0, 0, D(-22)), 1.0, weight=.8)
cyl("mug", .040, .092, (-1.02, -1.95, .533 * 1.28 + .046), red, "room", 28, bevel=.003, weight=1.5); cyl("coffee", .035, .002, (-1.02, -1.95, .533 * 1.28 + .0925), plain("coffee", (.02, .008, .004), .1), "room", 24, bevel=0)

# ── light ──────────────────────────────────────────────────────────────
def light(name, kind, loc, aim, power, color, size=.1, spot=None, blend=.6):
    d = bpy.data.lights.new(name, kind); d.energy, d.color = power, color
    if kind == "AREA": d.shape = "DISK" if isinstance(size, float) else "RECTANGLE"; d.size = size if isinstance(size, float) else size[0]; d.size_y = size if isinstance(size, float) else size[1]
    if kind == "SPOT": d.spot_size, d.spot_blend, d.shadow_soft_size = D(spot), blend, size
    o = bpy.data.objects.new(name, d); col.objects.link(o); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
light("lamp light", "SPOT", bulb + Vector((0, 0, -.035)), (-.02, .86, DT), 23, (1, .62, .32), .035, 168, .8)
light("fill", "AREA", (-.2, -1.2, 2.5), (0, 1.9, 1.1), 17, (1, .74, .52), 1.6)
light("moon", "AREA", (1.0, Y1 + .25, 2.05), (.2, .3, .9), 60, (.36, .52, 1.0), (1.9, .8))
light("street", "AREA", (1.4, Y1 + .3, 1.75), (-1.0, 1.0, 2.5), 16, (1, .48, .18), (1.2, .3))
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.10, .14, .30, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .10
# what can be touched besides the screens: a rectangle around each, facing the chair
def around(*names):
    deps(); eye = Vector((0, 0, 1.25)); pts = [o.matrix_world @ v.co for n in names for o in bpy.data.objects if o.type == "MESH" and (o.name.split(".")[0] == n.split(".")[0] or o.name.startswith(n + " ") or (n == "fruit" and o.name.startswith("fruit"))) for v in o.data.vertices]
    lo, hi = [Vector([f(p[i] for p in pts) for i in range(3)]) for f in (min, max)]; c = (lo + hi) / 2; d = (c - eye).normalized(); side = d.cross(Vector((0, 0, 1))).normalized(); up = side.cross(d); a_, b_ = [p.dot(side) for p in pts], [p.dot(up) for p in pts]
    c = side * (min(a_) + max(a_)) / 2 + up * (min(b_) + max(b_)) / 2 + d * c.dot(d); r = lambda v: round(v, 3)
    return dict(x=r(c.x), y=r(c.z), z=r(-c.y), width=r(max(a_) - min(a_)), height=r(max(b_) - min(b_)), yaw=r(math.degrees(math.atan2(d.x, d.y))), pitch=r(math.degrees(math.asin(d.z))))
things = dict(lamp=around("lamp"), mask=around("mask"), ball=around(ball.name), egg=around("egg"), crate=around("crate", "fruit"), disk=around("disk", "platter"), notes=around("form"), map=around("rail map"))
json.dump(dict(screens=screens, terminal=terminal, bulb=list(bulb), things=things), open(f"{WORK}/layout.json", "w"), indent=1)

# ── cameras and render settings ────────────────────────────────────────
def cam(name, loc, yaw, pitch, fov, shift=0):
    c = bpy.data.cameras.new(name); c.sensor_fit = "VERTICAL"; c.angle_y = D(fov); c.shift_x = shift; o = bpy.data.objects.new(name, c); col.objects.link(o); o.location = loc; o.rotation_euler = (D(90 + pitch), 0, D(-yaw)); return o
cam("folder", (-.05, .50, 1.36), -4, -56, 38); cam("share", (-.05, -1.75, 1.62), 3, -9, 44, -.22); cam("seat", (0, 0, 1.25), 0, -8, 52); cam("lobby", (0, -2.6, 1.72), 0, -7, 52, -.33); cam("stand", (0, -.25, 1.68), -138, -14, 60); cam("left", (0, 0, 1.25), -33, -8, 52); cam("right", (0, 0, 1.25), 33, -4, 52); cam("desk", (0, .15, 1.45), 0, -42, 52)
sc.camera = bpy.data.objects["seat"]; sc.render.engine = "CYCLES"; sc.cycles.device = "GPU"; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = .6
print("@@ faces", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"), "objects", len(bpy.data.objects), "bulb", [round(v, 3) for v in bulb])
bpy.ops.wm.save_as_mainfile(filepath=f"{WORK}/room.blend")
