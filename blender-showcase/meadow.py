"""A living meadow for the showcase films: grass blades and wildflowers instanced by Geometry Nodes,
growing outward from a point over time and moving in a gentle breeze that settles at the end.
Time is a modifier input (the film's output frame), so it works with time-remapped scenes too."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

import common as c


# ── meshes ──────────────────────────────────────────────────────────────────
def blade_mesh(name, height, width, bend, twist, seg=7):
    """One grass blade standing on its origin: tapered, curved, slightly twisted."""
    bm = bmesh.new()
    rows = []
    for i in range(seg + 1):
        t = i / seg
        half = width * 0.5 * (1 - t) ** 0.85 + 0.0004
        ang = twist * t
        side = Vector((math.cos(ang), math.sin(ang), 0)) * half
        centre = Vector((bend * height * t * t, 0, height * t))
        rows.append((bm.verts.new(centre - side), bm.verts.new(centre + side)))
    for (a0, b0), (a1, b1) in zip(rows, rows[1:]):
        bm.faces.new((a0, b0, b1, a1))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def _petal(bm, length, width, cup, angle, tilt, z, base_r, segs=5):
    """A cupped petal as a small grid, pointing outward at `angle`, lifted by `tilt`."""
    verts = []
    for i in range(segs + 1):
        u = i / segs
        row = []
        for j in (-1, 0, 1):
            w = width * 0.5 * math.sin(math.pi * min(1.0, u * 1.05)) ** 0.7 * j
            r = base_r + length * u
            lift = math.sin(tilt) * length * u + cup * (abs(j) * 0.5 + u * u * 0.3) * length
            row.append(Vector((r * math.cos(angle) - w * math.sin(angle), r * math.sin(angle) + w * math.cos(angle), z + lift)))
        verts.append([bm.verts.new(v) for v in row])
    faces = []
    for r0, r1 in zip(verts, verts[1:]):
        faces.append(bm.faces.new((r0[0], r0[1], r1[1], r1[0])))
        faces.append(bm.faces.new((r0[1], r0[2], r1[2], r1[1])))
    return faces


def flower_mesh(name, kind, height, rng):
    """A wildflower standing on its origin: stem, petals, centre. Material slots: 0 stem, 1 petal, 2 centre."""
    bm = bmesh.new()
    stem = bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.0028, radius2=0.0018, depth=height)
    for v in stem["verts"]:
        v.co.z += height / 2
        v.co.x += 0.02 * (v.co.z / height) ** 2  # a slight lean
    stem_faces = set(bm.faces)
    head_z = height
    petal_faces, centre_faces = [], []
    if kind == "daisy":
        n, length, width, cup, tilt, base_r, centre_r = 16, 0.032, 0.009, 0.05, math.radians(10), 0.007, 0.008
    elif kind == "poppy":
        n, length, width, cup, tilt, base_r, centre_r = 4, 0.03, 0.036, 0.5, math.radians(38), 0.003, 0.005
    else:  # cornflower
        n, length, width, cup, tilt, base_r, centre_r = 9, 0.016, 0.008, 0.25, math.radians(25), 0.004, 0.004
    for k in range(n):
        ang = k / n * math.tau + rng.uniform(-0.08, 0.08)
        petal_faces += _petal(bm, length * rng.uniform(0.9, 1.08), width, cup, ang, tilt, head_z, base_r)
    disc = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=centre_r)
    for v in disc["verts"]:
        v.co.z = v.co.z * 0.55 + head_z + 0.002
        v.co.x += 0.02  # sits on the leaning stem's tip
    centre_faces = list({f for v in disc["verts"] for f in v.link_faces})
    for f in petal_faces:
        f.material_index = 1
    for f in centre_faces:
        f.material_index = 2
    # move petals onto the leaning stem tip
    for v in {v for f in petal_faces for v in f.verts}:
        v.co.x += 0.02
    if kind == "daisy":  # a daisy turns its face toward the viewer (-Y) instead of lying flat
        head = {v for f in petal_faces + centre_faces for v in f.verts}
        pivot = Vector((0.02, 0.0, head_z))
        turn = Matrix.Rotation(math.radians(55), 4, "X")
        for v in head:
            v.co = pivot + (turn @ (v.co - pivot).to_4d()).to_3d()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


# ── materials ───────────────────────────────────────────────────────────────
def _translucent_mix(t, colour_socket, rough=0.45, trans=0.4):
    p = t.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Roughness"].default_value = rough
    t.links.new(colour_socket, p.inputs["Base Color"])
    tr = t.nodes.new("ShaderNodeBsdfTranslucent")
    t.links.new(colour_socket, tr.inputs["Color"])
    mix = t.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = trans
    t.links.new(p.outputs[0], mix.inputs[1])
    t.links.new(tr.outputs[0], mix.inputs[2])
    out = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(mix.outputs[0], out.inputs["Surface"])
    return p


def grass_material():
    """Each blade its own shade (fresh green to sun-dried gold), darker at the root; glows when backlit."""
    m = bpy.data.materials.new("Grass")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    info = t.nodes.new("ShaderNodeObjectInfo")
    shade = t.nodes.new("ShaderNodeValToRGB")
    els = shade.color_ramp.elements
    els[0].position, els[0].color = 0.0, (0.06, 0.16, 0.025, 1)
    els[1].position, els[1].color = 1.0, (0.52, 0.42, 0.13, 1)
    e = els.new(0.55)
    e.color = (0.2, 0.36, 0.06, 1)
    t.links.new(info.outputs["Random"], shade.inputs["Fac"])
    tc = t.nodes.new("ShaderNodeTexCoord")
    sep = t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(tc.outputs["Generated"], sep.inputs[0])
    root = t.nodes.new("ShaderNodeMapRange")
    root.inputs["To Min"].default_value = 0.35
    root.inputs["To Max"].default_value = 1.15
    t.links.new(sep.outputs["Z"], root.inputs["Value"])
    mult = t.nodes.new("ShaderNodeMix")
    mult.data_type = "RGBA"
    mult.blend_type = "MULTIPLY"
    mult.inputs["Factor"].default_value = 1.0
    t.links.new(shade.outputs["Color"], mult.inputs["A"])
    comb = t.nodes.new("ShaderNodeCombineColor")
    for k in ("Red", "Green", "Blue"):
        t.links.new(root.outputs["Result"], comb.inputs[k])
    t.links.new(comb.outputs["Color"], mult.inputs["B"])
    _translucent_mix(t, mult.outputs["Result"], rough=0.42, trans=0.45)
    return m


def petal_material(name, colours, trans=0.35):
    """Petals: a few hues picked per flower, a touch of translucency so sunlight shows through."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    info = t.nodes.new("ShaderNodeObjectInfo")
    ramp = t.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT" if len(colours) > 2 else "LINEAR"
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (*colours[0], 1)
    els[1].position, els[1].color = 0.5 if len(colours) > 1 else 1.0, (*colours[min(1, len(colours) - 1)], 1)
    for k, col in enumerate(colours[2:], start=2):
        els.new(k / len(colours)).color = (*col, 1)
    t.links.new(info.outputs["Random"], ramp.inputs["Fac"])
    _translucent_mix(t, ramp.outputs["Color"], rough=0.5, trans=trans)
    return m


# ── geometry nodes ──────────────────────────────────────────────────────────
class _G:
    def __init__(self, name):
        self.ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
        self.ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
        self.ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        self.N, self.L = self.ng.nodes, self.ng.links
        self.gin, self.gout = self.N.new("NodeGroupInput"), self.N.new("NodeGroupOutput")
        self.time = self.N.new("ShaderNodeValue")  # the film's output frame, set before each frame renders
        self.time.name = "Time"

    def T(self):
        return self.time.outputs[0]

    def link(self, a, b):
        if isinstance(a, (int, float, tuple)):
            b.default_value = a
        else:
            self.L.new(a, b)

    def math(self, op, a, b=None, c3=None):
        n = self.N.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, b, c3)):
            if v is not None:
                self.link(v, n.inputs[i])
        return n.outputs[0]

    def vmath(self, op, a, b=None):
        n = self.N.new("ShaderNodeVectorMath")
        n.operation = op
        self.link(a, n.inputs[0])
        if b is not None:
            self.link(b, n.inputs[1])
        return n.outputs["Value"] if op in ("LENGTH", "DISTANCE", "DOT_PRODUCT") else n.outputs["Vector"]

    def ramp01(self, value, lo, hi, interp="SMOOTHERSTEP"):
        n = self.N.new("ShaderNodeMapRange")
        n.interpolation_type = interp
        n.clamp = True
        self.link(value, n.inputs["Value"])
        self.link(lo, n.inputs["From Min"])
        self.link(hi, n.inputs["From Max"])
        return n.outputs["Result"]

    def rnd(self, lo, hi, seed, kind="FLOAT"):
        n = self.N.new("FunctionNodeRandomValue")
        n.data_type = kind
        ins = [s for s in n.inputs if s.enabled]
        ins[0].default_value, ins[1].default_value = lo, hi
        [s for s in ins if s.name == "Seed"][0].default_value = seed
        return [s for s in n.outputs if s.enabled][0]

    def sep(self, vec):
        n = self.N.new("ShaderNodeSeparateXYZ")
        self.link(vec, n.inputs[0])
        return n.outputs

    def comb(self, x, y, z):
        n = self.N.new("ShaderNodeCombineXYZ")
        for k, v in zip("XYZ", (x, y, z)):
            self.link(v, n.inputs[k])
        return n.outputs[0]


def build(name, ground, instances, centre, cam_xy, start, spread, grow, density_near, density_far, near_radius,
          seed, wind, size=(0.75, 1.3), pop=False, clear_radius=0.0, face_camera=False, min_z=None):
    """Instances `instances` (a collection) over `ground`. Each point starts growing at
    start + spread * (distance from centre) + jitter, over `grow` frames. wind = (up0, up1, calm0, calm1, angle).
    face_camera keeps each instance turned toward -Y (the camera side), for flowers whose heads face one way.
    min_z keeps instances off ground lower than that height (beaches, sea floor)."""
    g = _G(name)
    info = g.N.new("GeometryNodeObjectInfo")
    info.transform_space = "RELATIVE"
    info.inputs["Object"].default_value = ground
    pos = g.N.new("GeometryNodeInputPosition").outputs["Position"]
    px = g.sep(pos)
    dcam = g.vmath("LENGTH", g.vmath("SUBTRACT", g.comb(px["X"], px["Y"], 0.0), (cam_xy[0], cam_xy[1], 0.0)))
    dens = g.math("ADD", g.math("MULTIPLY", g.ramp01(dcam, near_radius * 2.6, near_radius, "LINEAR"), density_near - density_far), density_far)
    if clear_radius > 0:  # nothing right under the lens
        dens = g.math("MULTIPLY", dens, g.ramp01(dcam, clear_radius, clear_radius * 1.5, "LINEAR"))
    if min_z is not None:  # only on dry ground, above the shore (ground-local height)
        dens = g.math("MULTIPLY", dens, g.ramp01(px["Z"], min_z, min_z + 0.4, "LINEAR"))
    dist = g.N.new("GeometryNodeDistributePointsOnFaces")
    dist.distribute_method = "RANDOM"
    g.link(info.outputs["Geometry"], dist.inputs["Mesh"])
    g.link(dens, dist.inputs["Density"])
    dist.inputs["Seed"].default_value = seed
    # growth: outward from the centre
    p2 = g.sep(g.N.new("GeometryNodeInputPosition").outputs["Position"])
    dcen = g.vmath("LENGTH", g.vmath("SUBTRACT", g.comb(p2["X"], p2["Y"], 0.0), (centre[0], centre[1], 0.0)))
    begin = g.math("ADD", g.math("MULTIPLY_ADD", dcen, spread, start), g.rnd(0.0, 14.0, seed + 1))
    grown = g.ramp01(g.T(), begin, g.math("ADD", begin, float(grow)))
    if pop:  # flowers spring up: a small overshoot that settles
        over = g.math("MULTIPLY", g.math("SINE", g.math("MULTIPLY", grown, math.pi)), 0.12)
        grown = g.math("ADD", grown, over)
    # breeze: rolling gusts across the field, rising with the meadow and settling at the very end
    up0, up1, calm0, calm1, angle = wind
    amp = g.math("MULTIPLY", g.math("MULTIPLY", g.ramp01(g.T(), up0, up1), g.math("SUBTRACT", 1.0, g.ramp01(g.T(), calm0, calm1))), angle)
    phase = g.math("MULTIPLY_ADD", p2["X"], 0.42, g.math("MULTIPLY", p2["Y"], 0.27))
    gust = g.math("ADD", g.math("SINE", g.math("MULTIPLY_ADD", g.T(), 0.19, phase)), g.math("MULTIPLY", g.math("SINE", g.math("MULTIPLY_ADD", g.T(), 0.47, g.math("MULTIPLY", phase, 2.3))), 0.35))
    sway = g.math("MULTIPLY", g.math("ADD", gust, 0.6), amp)
    flutter = g.math("MULTIPLY", g.math("SINE", g.math("MULTIPLY_ADD", g.T(), 0.9, g.rnd(0.0, 6.3, seed + 2))), g.math("MULTIPLY", amp, 0.25))
    euler = g.comb(g.math("MULTIPLY", g.math("ADD", sway, flutter), 0.8), g.math("MULTIPLY", g.math("ADD", sway, flutter), 0.6), g.rnd(-0.5, 0.5, seed + 3) if face_camera else g.rnd(0.0, math.tau, seed + 3))
    rot = g.N.new("FunctionNodeEulerToRotation")
    g.link(euler, rot.inputs["Euler"])
    scale = g.math("MULTIPLY", grown, g.rnd(size[0], size[1], seed + 4))
    # drop points that have not sprouted yet (cheaper to render)
    alive = g.N.new("GeometryNodeDeleteGeometry")
    alive.domain = "POINT"
    g.link(dist.outputs["Points"], alive.inputs["Geometry"])
    g.link(g.math("LESS_THAN", grown, 0.002), alive.inputs["Selection"])
    coll = g.N.new("GeometryNodeCollectionInfo")
    coll.inputs["Collection"].default_value = instances
    coll.inputs["Separate Children"].default_value = True
    coll.inputs["Reset Children"].default_value = True
    inst = g.N.new("GeometryNodeInstanceOnPoints")
    g.link(alive.outputs["Geometry"], inst.inputs["Points"])
    g.link(coll.outputs["Instances"], inst.inputs["Instance"])
    inst.inputs["Pick Instance"].default_value = True
    g.link(g.rnd(0, 1000, seed + 5, "INT"), inst.inputs["Instance Index"])
    g.link(rot.outputs["Rotation"], inst.inputs["Rotation"])
    g.link(scale, inst.inputs["Scale"])
    g.link(inst.outputs["Instances"], g.gout.inputs[0])
    me = bpy.data.meshes.new(name)
    obj = c.link(bpy.data.objects.new(name, me))
    mod = obj.modifiers.new(name, "NODES")
    mod.node_group = g.ng
    return obj, g.time


def blade_collection(rng, count=6):
    coll = bpy.data.collections.new("GrassBlades")  # not linked to the scene: only used as instances
    mat = grass_material()
    for i in range(count):
        me = blade_mesh(f"Blade{i}", rng.uniform(0.28, 0.55), rng.uniform(0.008, 0.013), rng.uniform(0.08, 0.28) * rng.choice((1, -1)), rng.uniform(-0.6, 0.6))
        me.materials.append(mat)
        coll.objects.link(bpy.data.objects.new(f"Blade{i}", me))
    return coll


def flower_collection(rng):
    coll = bpy.data.collections.new("Wildflowers")
    stem = c.principled("Stem", (0.09, 0.2, 0.04), rough=0.5)
    petals = {
        "daisy": petal_material("DaisyPetal", [(0.92, 0.9, 0.84), (0.96, 0.93, 0.88)], trans=0.6),
        "poppy": petal_material("PoppyPetal", [(0.8, 0.07, 0.03), (0.9, 0.2, 0.04), (0.85, 0.12, 0.05)]),
        "cornflower": petal_material("CornflowerPetal", [(0.18, 0.24, 0.75), (0.42, 0.24, 0.68)]),
    }
    centres = {"daisy": c.principled("DaisyCentre", (0.95, 0.66, 0.06), rough=0.6), "poppy": c.principled("PoppyCentre", (0.03, 0.025, 0.02), rough=0.6), "cornflower": c.principled("CornCentre", (0.12, 0.08, 0.25), rough=0.6)}
    mix = ["daisy"] * 5 + ["poppy"] * 4 + ["cornflower"] * 3
    for i, kind in enumerate(mix):
        me = flower_mesh(f"Flower{i}", kind, rng.uniform(0.22, 0.42), rng)
        for mat in (stem, petals[kind], centres[kind]):
            me.materials.append(mat)
        coll.objects.link(bpy.data.objects.new(f"Flower{i}", me))
    return coll
