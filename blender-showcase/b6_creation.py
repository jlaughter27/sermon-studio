"""B6 — Creation (30 s): one unbroken camera move through the days of creation (Genesis 1).

 0–3 s   darkness over the deep: slow swells on a black sea, low mist
 3–7 s   light: a point of light breaks on the horizon and lays a path across the water
 7–11 s  the expanse: the mist lifts off the sea, the sky forms (the waters above from the waters below)
11–15 s  dry land: a coast and hills rise out of the sea, wet and streaming, then dry
15–20 s  plants: grass spreads, trees rise on the hills, wildflowers spring up
18–24 s  lights in the sky: stars and a thin crescent moon, then the sun rises where the light first broke
22–28 s  birds cross the sunrise
27–30 s  rest: breeze and sea settle; the last frame holds (Remotion sets Genesis 1:1 on top)

Cycles. Built from nothing: Blender's ocean simulation, a physical sky, scanned sand and earth and a
photographed morning sky (Poly Haven, CC0), and the meadow from B2.
Needs: npm run showcase:assets (coast_sand_01, forest_ground_04, kloppenheim_06_puresky)."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import common as c  # noqa: E402
import meadow  # noqa: E402

FRAMES = 900
LIGHT = (90, 200)  # light breaks
SKY = (190, 330)  # mist lifts, sky forms
LAND = (318, 452)  # land rises
DRY = (436, 530)  # the new land dries
GREEN = (452, 640)  # grass and trees spread
FLOWERS = (600, 700)
STARS = (470, 560)  # stars and moon appear ...
STARS_OUT = (640, 730)  # ... and fade as the day comes
SUN = (548, 770)  # sun rises
PHOTO = (650, 770)  # the photographed morning sky takes over
BIRDS = (650, 880)
SETTLE = (800, 896)  # breeze and sea come to rest

opts = c.args()
scene = c.reset(seed=61)
c.setup_render(scene, FRAMES, opts, samples=96, motion_blur=False, look="Punchy", exposure=0.0, engine="CYCLES")
cy = scene.cycles
cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transparent_max_bounces = 6, 3, 3, 10
cy.volume_step_rate, cy.volume_max_steps = 4.0, 128
cy.adaptive_threshold = 0.02 if opts["preview"] else 0.01
rng = random.Random(61)


def sock(node, name, out=False):
    """The enabled socket called `name` (Mix nodes have one per data type)."""
    return [s for s in (node.outputs if out else node.inputs) if s.name == name and s.enabled][0]


def ease(f, span, fn=c.smooth):
    return fn(c.window(f, *span))


# ── where things are ────────────────────────────────────────────────────────
# +Y is forward. The light breaks (and later the sun rises) a little right of straight ahead, over the sea.
SUN_AZ = Vector((0.2, 1.0, 0.0)).normalized()
SUN_ELEV = lambda f: -6.0 + 13.0 * ease(f, SUN, c.ease_in_out)  # degrees: below the horizon until ~19 s


def sun_dir(elev_deg):
    e = math.radians(elev_deg)
    return Vector((SUN_AZ.x * math.cos(e), SUN_AZ.y * math.cos(e), math.sin(e)))


# ── terrain: a coast running away to the left, with rolling hills and far mountains ─
def shore_x(y):
    return 4.0 - 0.2 * (y - 20.0) + 6.0 * np.sin(y * 0.019 + 1.3) + 2.5 * np.sin(y * 0.061 + 0.4)


def fbm(x, y, scale, octaves=5, seed=0.0):
    out = np.empty_like(x)
    for i in range(len(x)):
        out[i] = noise.fractal(Vector((x[i] * scale + seed, y[i] * scale - seed, 0.0)), 0.55, 2.0, octaves)
    return out


def height(x, y):
    d = shore_x(y) - x  # distance inland (negative = under the sea)
    sea = -9.0 * (1 - np.exp(np.minimum(d, 0) / 22.0))
    beach = 2.6 * (1 - np.exp(-np.maximum(d, 0) / 10.0))
    rolling = fbm(x, y, 0.018, 4, 3.1)
    hills = fbm(x, y, 0.0045, 5, 9.7)
    land = c_smooth(d, 6, 50) * (2.2 + 1.8 * rolling) + c_smooth(d, 30, 320) * (14 + 16 * hills) + c_smooth(d, 280, 1100) * (60 + 70 * hills)
    return np.where(d < 0, sea, beach + land * (d > 0))


def c_smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def warp(v, centre, lo, hi, b=0.12):
    """Grid coordinate v in [-1, 1] -> world, dense near `centre` (fine detail where the camera ends)."""
    s = b * v + (1 - b) * v ** 3
    return np.where(v < 0, centre + s * (centre - lo), centre + s * (hi - centre))


CAM_END = Vector((-5.0, 24.0, 0.0))
NX, NY = 640, 760
bpy.ops.mesh.primitive_grid_add(x_subdivisions=NX, y_subdivisions=NY, size=2)
terrain = bpy.context.object
terrain.name = "Land"
me = terrain.data
co = np.empty(len(me.vertices) * 3, dtype=np.float32)
me.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
gx = warp(co[:, 0].astype(np.float64), CAM_END.x, -1100.0, 260.0)
gy = warp(co[:, 1].astype(np.float64), CAM_END.y, -160.0, 1500.0)
gz = height(gx, gy)
co[:, 0], co[:, 1], co[:, 2] = gx, gy, gz
me.vertices.foreach_set("co", co.ravel())
me.update()
bm = bmesh.new()  # drop the deep sea floor nobody can see
bm.from_mesh(me)
deep = [v for v in bm.verts if v.co.z < -8.6 and v.co.x > shore_x(v.co.y) + 140]
bmesh.ops.delete(bm, geom=deep, context="VERTS")
bm.to_mesh(me)
bm.free()
for p in me.polygons:
    p.use_smooth = True
END_Z = float(height(np.array([CAM_END.x]), np.array([CAM_END.y]))[0])
print(f"SHOWCASE land: {len(me.vertices)} verts; ground at the end camera {END_Z:.2f} m", flush=True)

# ── camera path: low over the sea, then forward and up onto the new shore ───
KEYS = [  # (frame, position, aim)
    (1, Vector((30.0, -78.0, 1.25)), Vector((20.0, 60.0, 1.3))),
    (330, Vector((24.0, -48.0, 2.0)), Vector((12.0, 90.0, 2.6))),
    (560, Vector((10.0, -12.0, 3.6)), Vector((6.0, 110.0, 3.6))),
    (FRAMES, Vector((CAM_END.x, CAM_END.y, END_Z + 1.75)), Vector((10.0, 150.0, END_Z + 0.6))),
]


def hermite(f, idx):
    """Catmull-Rom through KEYS (by frame), coming to rest at the last key."""
    for i in range(len(KEYS) - 1):
        f0, f1 = KEYS[i][0], KEYS[i + 1][0]
        if f <= f1:
            break
    t = c.clamp01((f - f0) / (f1 - f0))
    p = [k[idx] for k in KEYS]
    fr = [k[0] for k in KEYS]

    def tangent(j):
        if j == len(KEYS) - 1:
            return Vector((0, 0, 0))
        a, b = max(0, j - 1), j + 1
        return (p[b] - p[a]) / (fr[b] - fr[a]) * (fr[i + 1] - fr[i])

    m0, m1 = tangent(i), tangent(i + 1)
    t2, t3 = t * t, t * t * t
    return p[i] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + p[i + 1] * (-2 * t3 + 3 * t2) + m1 * (t3 - t2)


cam = c.camera(KEYS[0][1], KEYS[0][2], lens=24)
cam.data.clip_end = 30000

# ── the sea: Blender's ocean simulation near the camera, a calm far plane to the horizon ─
OCEAN_TILE, OCEAN_RX, OCEAN_RY = 50.0, 8, 11
bpy.ops.mesh.primitive_plane_add(size=1, location=(-125.0, -105.0, 0))  # the simulated patch spans x -150..250, y -130..420
ocean = bpy.context.object
ocean.name = "Ocean"
om = ocean.modifiers.new("Ocean", "OCEAN")
om.geometry_mode = "GENERATE"
om.spectrum = "PIERSON_MOSKOWITZ"
om.resolution = 12 if opts["preview"] else 16
om.spatial_size = int(OCEAN_TILE)
om.repeat_x, om.repeat_y = OCEAN_RX, OCEAN_RY
om.size = 1.0
om.wave_scale = 0.45
om.choppiness = 0.9
om.wind_velocity = 9.0
om.wave_alignment = 0.35
om.wave_direction = math.radians(60)
om.damping = 0.5
om.depth = 60
om.use_normals = True
om.use_foam = True
om.foam_layer_name = "foam"
om.foam_coverage = 0.45
om.random_seed = 7
calm = meadow._G("CalmEdges")  # waves flatten over the last 60 m of the patch
cpos = calm.N.new("GeometryNodeInputPosition").outputs["Position"]
cp = calm.sep(cpos)
x0, x1 = -OCEAN_TILE / 2, OCEAN_TILE * OCEAN_RX - OCEAN_TILE / 2
y0, y1 = -OCEAN_TILE / 2, OCEAN_TILE * OCEAN_RY - OCEAN_TILE / 2
edge_k = calm.math("MINIMUM", calm.math("MINIMUM", calm.ramp01(cp["X"], x0, x0 + 60), calm.ramp01(cp["X"], x1, x1 - 60)),
                   calm.math("MINIMUM", calm.ramp01(cp["Y"], y0, y0 + 60), calm.ramp01(cp["Y"], y1, y1 - 60)))
setp = calm.N.new("GeometryNodeSetPosition")
calm.link(calm.gin.outputs[0], setp.inputs["Geometry"])
calm.link(calm.comb(cp["X"], cp["Y"], calm.math("MULTIPLY", cp["Z"], edge_k)), setp.inputs["Position"])
calm.link(setp.outputs[0], calm.gout.inputs[0])
calm_mod = ocean.modifiers.new("CalmEdges", "NODES")
calm_mod.node_group = calm.ng
# the far sea is a frame around the simulated patch (overlapping only its calm outer 12 m), so it never
# shows through the troughs of the real waves
ox, oy = ocean.location.x, ocean.location.y
ix0, ix1, iy0, iy1 = ox + x0 + 12, ox + x1 - 12, oy + y0 + 12, oy + y1 - 12
R = 15000.0
fv = [(-R, -R, 0), (R, -R, 0), (R, R, 0), (-R, R, 0), (ix0, iy0, 0), (ix1, iy0, 0), (ix1, iy1, 0), (ix0, iy1, 0)]
ff = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
far_me = bpy.data.meshes.new("FarSea")
far_me.from_pydata(fv, [], ff)
far_sea = c.link(bpy.data.objects.new("FarSea", far_me))
far_sea.location.z = -0.03


def water_material():
    m = bpy.data.materials.new("Water")
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.004, 0.016, 0.022, 1)
    b.inputs["IOR"].default_value = 1.333
    tc = t.nodes.new("ShaderNodeTexCoord")
    n = t.nodes.new("ShaderNodeTexNoise")  # glossiness varies across the swell
    n.inputs["Scale"].default_value = 0.08
    t.links.new(tc.outputs["Object"], n.inputs["Vector"])
    r = t.nodes.new("ShaderNodeMapRange")
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 0.035, 0.11
    t.links.new(n.outputs["Fac"], r.inputs["Value"])
    # small ripples on top of the simulated swell (and all the waves on the far plane)
    rip = t.nodes.new("ShaderNodeTexNoise")
    rip.inputs["Scale"].default_value = 2.2
    rip.inputs["Detail"].default_value = 6
    rip.noise_dimensions = "4D"
    rip.name = "Ripples"
    t.links.new(tc.outputs["Object"], rip.inputs["Vector"])
    bump = t.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.05
    t.links.new(rip.outputs["Fac"], bump.inputs["Height"])
    t.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    foam = t.nodes.new("ShaderNodeAttribute")
    foam.attribute_name = "foam"
    fr = t.nodes.new("ShaderNodeMapRange")
    fr.inputs["From Min"].default_value, fr.inputs["From Max"].default_value = 0.35, 1.0
    fr.inputs["To Max"].default_value = 0.55
    t.links.new(foam.outputs["Fac"], fr.inputs["Value"])
    mixc = t.nodes.new("ShaderNodeMix")
    mixc.data_type = "RGBA"
    t.links.new(fr.outputs["Result"], sock(mixc, "Factor"))
    sock(mixc, "A").default_value = (0.004, 0.016, 0.022, 1)
    sock(mixc, "B").default_value = (0.75, 0.8, 0.8, 1)
    t.links.new(sock(mixc, "Result", True), b.inputs["Base Color"])
    mixr = t.nodes.new("ShaderNodeMix")
    t.links.new(fr.outputs["Result"], sock(mixr, "Factor"))
    t.links.new(r.outputs["Result"], sock(mixr, "A"))
    sock(mixr, "B").default_value = 0.7
    t.links.new(sock(mixr, "Result", True), b.inputs["Roughness"])
    return m, rip


water, ripples = water_material()
c.assign(ocean, water)
c.assign(far_sea, water)

# ── the land's surface: wet sand at the shore, earth inland, green spreading over it ─
def scan(t, tex, vec, colour_space=True):
    out = {}
    for kind, ext, col in (("diff", "jpg", True), ("rough", "jpg", False), ("nor_gl", "jpg", False), ("disp", "png", False)):
        n = t.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(c.asset(tex, f"{tex}_{kind}_2k.{ext}"), check_existing=True)
        n.image.colorspace_settings.name = "sRGB" if col else "Non-Color"
        t.links.new(vec, n.inputs["Vector"])
        out[kind] = n.outputs["Color"]
    return out


def land_material():
    m = bpy.data.materials.new("Land")
    m.use_nodes = True
    t = m.node_tree
    N, L = t.nodes, t.links
    b = N["Principled BSDF"]

    def node(kind, **inputs):
        n = N.new(kind)
        for k, v in inputs.items():
            if isinstance(v, bpy.types.NodeSocket):
                L.new(v, n.inputs[k])
            else:
                n.inputs[k].default_value = v
        return n

    def math_(op, a, b2=None, clamp=False):
        n = N.new("ShaderNodeMath")
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b2)):
            if v is None:
                continue
            if isinstance(v, bpy.types.NodeSocket):
                L.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    def mix(fac, a, bb, kind="RGBA", blend="MIX"):
        n = N.new("ShaderNodeMix")
        n.data_type = kind
        if kind == "RGBA":
            n.blend_type = blend
        for name, v in (("Factor", fac), ("A", a), ("B", bb)):
            s = sock(n, name)
            if isinstance(v, bpy.types.NodeSocket):
                L.new(v, s)
            else:
                s.default_value = v
        return sock(n, "Result", True)

    def ramp(v, a, bb):
        n = node("ShaderNodeMapRange", Value=v)
        n.inputs["From Min"].default_value, n.inputs["From Max"].default_value = a, bb
        n.interpolation_type = "SMOOTHSTEP"
        return n.outputs["Result"]

    def value(name, v):
        n = N.new("ShaderNodeValue")
        n.name = name
        n.outputs[0].default_value = v
        return n.outputs[0]

    tc = N.new("ShaderNodeTexCoord")
    obj = tc.outputs["Object"]
    xyz = node("ShaderNodeSeparateXYZ", Vector=obj).outputs
    # warped coordinates so the scans never visibly repeat
    warpn = node("ShaderNodeTexNoise", Vector=obj, Scale=0.05)
    wv = N.new("ShaderNodeVectorMath")
    wv.operation = "MULTIPLY_ADD"
    L.new(warpn.outputs["Color"], wv.inputs[0])
    wv.inputs[1].default_value = (5.0, 5.0, 0.0)
    L.new(obj, wv.inputs[2])
    sand_map = node("ShaderNodeMapping", Vector=wv.outputs["Vector"])
    sand_map.inputs["Scale"].default_value = (1 / 2.6,) * 3
    earth_map = node("ShaderNodeMapping", Vector=wv.outputs["Vector"])
    earth_map.inputs["Scale"].default_value = (1 / 2.2,) * 3
    sand = scan(t, "coast_sand_01", sand_map.outputs["Vector"])
    earth = scan(t, "forest_ground_04", earth_map.outputs["Vector"])
    # zones: sand up to ~1.5 m above the sea (wavy edge), earth above
    edge = node("ShaderNodeTexNoise", Vector=obj, Scale=0.09).outputs["Fac"]
    zsand = math_("SUBTRACT", 1.0, ramp(math_("ADD", xyz["Z"], math_("MULTIPLY", edge, 1.2)), 1.7, 2.5))
    col = mix(zsand, earth["diff"], sand["diff"])
    rough = mix(zsand, earth["rough"], sand["rough"])
    nor = mix(zsand, earth["nor_gl"], sand["nor_gl"])
    disp = mix(zsand, earth["disp"], sand["disp"])
    # green spreads outward from the end of the camera path (the grass grows there in 3D); far land is shaded
    flat = N.new("ShaderNodeCombineXYZ")
    L.new(xyz["X"], flat.inputs["X"])
    L.new(xyz["Y"], flat.inputs["Y"])
    dv = N.new("ShaderNodeVectorMath")
    dv.operation = "DISTANCE"
    L.new(flat.outputs[0], dv.inputs[0])
    dv.inputs[1].default_value = (CAM_END.x, CAM_END.y, 0.0)
    dist = dv.outputs["Value"]
    radius = value("GreenRadius", 0.0)
    jitter = math_("MULTIPLY", node("ShaderNodeTexNoise", Vector=obj, Scale=0.012).outputs["Fac"], 90.0)
    spread = math_("SUBTRACT", 1.0, ramp(math_("SUBTRACT", math_("ADD", dist, jitter), radius), -70.0, 0.0))
    far = ramp(dist, 24.0, 46.0)
    green_f = math_("MULTIPLY", math_("MULTIPLY", spread, far), math_("SUBTRACT", 1.0, zsand))
    gpatch = node("ShaderNodeTexNoise", Vector=obj, Scale=0.035, Detail=6.0, Roughness=0.62)
    gramp = N.new("ShaderNodeValToRGB")
    els = gramp.color_ramp.elements
    els[0].position, els[0].color = 0.3, (0.035, 0.07, 0.016, 1)
    els[1].position, els[1].color = 0.72, (0.2, 0.25, 0.06, 1)
    els.new(0.52).color = (0.07, 0.15, 0.028, 1)
    L.new(gpatch.outputs["Fac"], gramp.inputs["Fac"])
    fine = node("ShaderNodeTexNoise", Vector=obj, Scale=3.0, Detail=4.0)
    gcol = mix(1.0, gramp.outputs["Color"], math_("ADD", math_("MULTIPLY", fine.outputs["Fac"], 0.6), 0.7), blend="MULTIPLY")
    col = mix(green_f, col, gcol)
    rough = mix(green_f, rough, (0.85, 0.85, 0.85, 1))
    # wet: freshly risen ground is dark and glossy, drying from the top down
    wetline = value("WetLine", 50.0)  # ground-local height below which the land is still wet
    wet = math_("SUBTRACT", 1.0, ramp(math_("SUBTRACT", xyz["Z"], wetline), -0.2, 0.5))
    wet = math_("MULTIPLY", wet, math_("SUBTRACT", 1.0, green_f))
    col = mix(wet, col, mix(1.0, col, (0.38, 0.38, 0.38, 1), blend="MULTIPLY"))
    rough = mix(wet, rough, (0.12, 0.12, 0.12, 1))
    L.new(col, b.inputs["Base Color"])
    L.new(rough, b.inputs["Roughness"])
    nm = node("ShaderNodeNormalMap", Color=nor, Strength=1.2)
    L.new(nm.outputs["Normal"], b.inputs["Normal"])
    d = node("ShaderNodeDisplacement", Height=disp, Midlevel=0.5, Scale=0.07)
    L.new(d.outputs["Displacement"], N["Material Output"].inputs["Displacement"])
    m.displacement_method = "BUMP"  # relief as shading only: the land's look changes every frame, and true
    return m                        # displacement would rebuild 400k faces each time


land_mat = land_material()
c.assign(terrain, land_mat)
land_nodes = land_mat.node_tree.nodes

# ── trees for the hills ─────────────────────────────────────────────────────
def tree_collection(rng, count=5):
    coll = bpy.data.collections.new("Trees")
    bark = c.principled("Bark", (0.07, 0.05, 0.035), rough=0.85)
    leaves = meadow.petal_material("Leaves", [(0.05, 0.11, 0.03), (0.08, 0.15, 0.035), (0.1, 0.13, 0.03)], trans=0.3)
    for i in range(count):
        bm = bmesh.new()
        h = rng.uniform(5.0, 8.5)
        trunk = bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.22, radius2=0.1, depth=h * 0.6)
        for v in trunk["verts"]:
            v.co.z += h * 0.3
        crown = []
        for k in range(rng.randint(12, 18)):
            r = rng.uniform(0.7, 1.25) * h / 7
            ang, rad = rng.uniform(0, math.tau), rng.uniform(0, 1) ** 0.6 * h * 0.24
            zc = h * rng.uniform(0.5, 0.95)
            centre = Vector((math.cos(ang) * rad, math.sin(ang) * rad * 0.9, zc - rad * 0.35))
            blob = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
            for v in blob["verts"]:
                n = noise.noise(v.co * 2.6 + Vector((i * 3.1, k * 1.7, 0)))
                n2 = noise.noise(v.co * 7.0 + Vector((k, i, 2.0)))
                v.co = centre + v.co * (1 + 0.35 * n + 0.12 * n2)
                v.co.z = centre.z + (v.co.z - centre.z) * 0.72
            crown += list({f for v in blob["verts"] for f in v.link_faces})
        for f in crown:
            f.material_index = 1
        me = bpy.data.meshes.new(f"Tree{i}")
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = True
        me.materials.append(bark)
        me.materials.append(leaves)
        coll.objects.link(bpy.data.objects.new(f"Tree{i}", me))
    return coll


# ── living things: meadow near the end of the path, trees on the hills ──────
cam_xy = (CAM_END.x, CAM_END.y)
breeze = (GREEN[0] + 20, GREEN[0] + 90, SETTLE[0], SETTLE[1], 0.085)
grass, grass_time = meadow.build("Meadow", terrain, meadow.blade_collection(rng, 8), (CAM_END.x + 4, CAM_END.y + 6), cam_xy,
                                 start=GREEN[0], spread=2.2, grow=40, density_near=210, density_far=0.0, near_radius=15,
                                 seed=11, wind=breeze, clear_radius=1.4, min_z=2.05)
flowers, flower_time = meadow.build("Wildflowers", terrain, meadow.flower_collection(rng), (CAM_END.x + 4, CAM_END.y + 6), cam_xy,
                                    start=FLOWERS[0], spread=1.4, grow=18, density_near=14, density_far=0.0, near_radius=15,
                                    seed=29, wind=(breeze[0], breeze[1], breeze[2], breeze[3], 0.065), size=(1.15, 1.7), pop=True,
                                    clear_radius=1.8, face_camera=True, min_z=2.2)
trees, tree_time = meadow.build("Trees", terrain, tree_collection(rng), (CAM_END.x, CAM_END.y), cam_xy,
                                start=GREEN[0] + 30, spread=0.16, grow=45, density_near=0.0, density_far=0.0035, near_radius=30,
                                seed=41, wind=(breeze[0], breeze[1], breeze[2], breeze[3], 0.012), size=(0.7, 1.5), min_z=4.0)
living = ((grass_time, grass), (flower_time, flowers), (tree_time, trees))

# ── sky: darkness, the first light, a physical twilight sky with stars, then a photographed morning ─
w = bpy.data.worlds.new("World")
scene.world = w
w.use_nodes = True
wt = w.node_tree
WN, WL = wt.nodes, wt.links


def wnode(kind, name=None, **inputs):
    n = WN.new(kind)
    if name:
        n.name = name
    for k, v in inputs.items():
        if isinstance(v, bpy.types.NodeSocket):
            WL.new(v, n.inputs[k])
        else:
            n.inputs[k].default_value = v
    return n


def wmath(op, a, b=None, name=None):
    n = wnode("ShaderNodeMath", name)
    n.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, bpy.types.NodeSocket):
            WL.new(v, n.inputs[i])
        else:
            n.inputs[i].default_value = v
    return n.outputs[0]


def wvalue(name, v=0.0):
    return wnode("ShaderNodeValue", name).outputs[0]


def wscale(colour, k):
    n = wnode("ShaderNodeVectorMath")
    n.operation = "SCALE"
    WL.new(colour, n.inputs[0])
    WL.new(k, n.inputs["Scale"])
    return n.outputs["Vector"]


def wadd(a, b):
    n = wnode("ShaderNodeVectorMath")
    n.operation = "ADD"
    WL.new(a, n.inputs[0])
    WL.new(b, n.inputs[1])
    return n.outputs["Vector"]


wtc = wnode("ShaderNodeTexCoord")
view_dir = wtc.outputs["Generated"]
sky = wnode("ShaderNodeTexSky", "Sky")
sky.sky_type = "MULTIPLE_SCATTERING"
sky.sun_disc = False
sky.air_density, sky.aerosol_density, sky.ozone_density = 1.0, 1.6, 1.0
sky.altitude = 40.0
# light that comes before the sun: a glow on the horizon in the sun's direction
lightdir = wnode("ShaderNodeCombineXYZ", "LightDir")
dot = wnode("ShaderNodeVectorMath")
dot.operation = "DOT_PRODUCT"
WL.new(view_dir, dot.inputs[0])
WL.new(lightdir.outputs[0], dot.inputs[1])
d = wmath("MAXIMUM", dot.outputs["Value"], 0.0)
core = wmath("POWER", d, wvalue("CoreExp"))
halo = wmath("POWER", d, 70.0)
wide = wmath("POWER", d, 5.0)
glow_amt = wmath("ADD", wmath("ADD", wmath("MULTIPLY", wmath("MULTIPLY", core, 140.0), wvalue("Core")), wmath("MULTIPLY", wmath("MULTIPLY", halo, 2.2), wvalue("Halo"))), wmath("MULTIPLY", wide, 0.25))
glow = wscale(wnode("ShaderNodeRGB", "GlowColour").outputs[0], wmath("MULTIPLY", glow_amt, wvalue("Glow")))
# stars and the faintest blue in the dark
vor = wnode("ShaderNodeTexVoronoi", Vector=view_dir, Scale=260.0)
star = wmath("SUBTRACT", 1.0, wnode("ShaderNodeMapRange", Value=vor.outputs["Distance"], **{"From Min": 0.0, "From Max": 0.11}).outputs["Result"])
bright = wnode("ShaderNodeSeparateColor", Color=vor.outputs["Color"]).outputs["Red"]
star = wmath("MULTIPLY", wmath("POWER", star, 6.0), wmath("POWER", bright, 3.0))
above = wnode("ShaderNodeMapRange", Value=wnode("ShaderNodeSeparateXYZ", Vector=view_dir).outputs["Z"], **{"From Min": 0.0, "From Max": 0.12}).outputs["Result"]
stars = wmath("MULTIPLY", wmath("MULTIPLY", star, above), wmath("MULTIPLY", wvalue("Stars"), 60.0))
star_rgb = wscale(wnode("ShaderNodeRGB", "StarColour").outputs[0], stars)
# the photographed morning, turned so its sun sits where ours is
photo_map = wnode("ShaderNodeMapping", "PhotoMap", Vector=wtc.outputs["Generated"])
photo = wnode("ShaderNodeTexEnvironment", "Photo", Vector=photo_map.outputs["Vector"])
photo.image = bpy.data.images.load(c.asset("kloppenheim_06_puresky", "kloppenheim_06_puresky_2k.hdr"))
sky_part = wscale(sky.outputs["Color"], wvalue("SkyAmount"))
photo_part = wscale(photo.outputs["Color"], wvalue("PhotoAmount"))
# the dark before the light: a faint cold glow low on the horizon, so the swells catch a little of it
vz = wnode("ShaderNodeSeparateXYZ", Vector=view_dir).outputs["Z"]
horizon = wmath("POWER", wmath("SUBTRACT", 1.0, wmath("MAXIMUM", vz, 0.0)), 10.0)
deep = wscale(wnode("ShaderNodeRGB", "DeepColour").outputs[0], wmath("MULTIPLY", wvalue("Deep"), wmath("ADD", horizon, 0.08)))
total = wadd(wadd(wadd(wadd(sky_part, photo_part), glow), star_rgb), deep)
bg = WN["Background"]
WL.new(total, bg.inputs["Color"])
bg.inputs["Strength"].default_value = 1.0
WN["StarColour"].outputs[0].default_value = (0.8, 0.86, 1.0, 1)
WN["GlowColour"].outputs[0].default_value = (1.0, 0.9, 0.74, 1)
WN["DeepColour"].outputs[0].default_value = (0.32, 0.45, 0.8, 1)
SUN_ROT = (math.atan2(SUN_AZ.y, SUN_AZ.x) - math.pi / 2) % math.tau  # sky texture: rotation 0 puts the sun toward +Y
PHOTO_ELEV, PHOTO_SUN = c.hdri_sun("kloppenheim_06_puresky")
print(f"SHOWCASE photo sky sun at {math.degrees(PHOTO_ELEV):.1f} deg", flush=True)


def photo_rotation(elev_deg):
    """Mapping rotation that puts the photograph's sun at our sun (turned, then tilted down or up)."""
    d_new = sun_dir(elev_deg)
    d_old = Vector((SUN_AZ.x * math.cos(PHOTO_ELEV), SUN_AZ.y * math.cos(PHOTO_ELEV), math.sin(PHOTO_ELEV)))
    tilt = d_new.rotation_difference(d_old).to_matrix()
    turn = Matrix.Rotation(c.turn_sky_toward(PHOTO_SUN, SUN_AZ), 3, "Z")
    return (turn @ tilt).to_euler("XYZ")


# ── the sun (light, and a disc you can see), the moon, the mist ─────────────
sun = c.light("SUN", (0, 0, 50), 0.0, color=(1.0, 0.7, 0.45), size=math.radians(0.7), name="Sun")


def far_disc(name, radius):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=radius)
    o = bpy.context.object
    o.name = name
    for attr in ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter", "visible_shadow"):
        setattr(o, attr, False)
    return o


sun_disc = far_disc("SunDisc", 70.0)  # about 1.3 degrees across at 6 km: a touch larger than life
sun_mat = c.emissive("SunDiscMat", (1.0, 0.6, 0.3), 0.0)
c.assign(sun_disc, sun_mat)
sun_emit = sun_mat.node_tree.nodes["Emission"]

moon = far_disc("Moon", 75.0)
moon.visible_glossy = True
mm = bpy.data.materials.new("Moon")
mm.use_nodes = True
mt = mm.node_tree
mt.nodes.clear()
geo = mt.nodes.new("ShaderNodeNewGeometry")
mlight = mt.nodes.new("ShaderNodeCombineXYZ")
mlight.name = "MoonSun"
mdot = mt.nodes.new("ShaderNodeVectorMath")
mdot.operation = "DOT_PRODUCT"
mt.links.new(geo.outputs["Normal"], mdot.inputs[0])
mt.links.new(mlight.outputs[0], mdot.inputs[1])
mlit = mt.nodes.new("ShaderNodeMapRange")
mlit.inputs["From Min"].default_value, mlit.inputs["From Max"].default_value = -0.02, 0.22
mt.links.new(mdot.outputs["Value"], mlit.inputs["Value"])
mtex = mt.nodes.new("ShaderNodeTexNoise")  # the darker seas on the moon's face
mtex.inputs["Scale"].default_value = 0.02
mtex.inputs["Detail"].default_value = 5
maria = mt.nodes.new("ShaderNodeMapRange")
maria.inputs["To Min"].default_value, maria.inputs["To Max"].default_value = 0.55, 1.05
mt.links.new(mtex.outputs["Fac"], maria.inputs["Value"])
mamt = mt.nodes.new("ShaderNodeValue")
mamt.name = "MoonAmount"
m1 = mt.nodes.new("ShaderNodeMath")
m1.operation = "MULTIPLY"
mt.links.new(mlit.outputs["Result"], m1.inputs[0])
mt.links.new(maria.outputs["Result"], m1.inputs[1])
m2 = mt.nodes.new("ShaderNodeMath")
m2.operation = "MULTIPLY"
front = mt.nodes.new("ShaderNodeMath")  # only the near face: through the clear dark side we must not see the inside
front.operation = "SUBTRACT"
front.inputs[0].default_value = 1.0
mt.links.new(geo.outputs["Backfacing"], front.inputs[1])
m1b = mt.nodes.new("ShaderNodeMath")
m1b.operation = "MULTIPLY"
mt.links.new(m1.outputs[0], m1b.inputs[0])
mt.links.new(front.outputs[0], m1b.inputs[1])
mt.links.new(m1b.outputs[0], m2.inputs[0])
mt.links.new(mamt.outputs[0], m2.inputs[1])
memit = mt.nodes.new("ShaderNodeEmission")
memit.inputs["Color"].default_value = (1.0, 0.93, 0.82, 1)
m3 = mt.nodes.new("ShaderNodeMath")
m3.operation = "MULTIPLY"
mt.links.new(m2.outputs[0], m3.inputs[0])
m3.inputs[1].default_value = 7.0
mt.links.new(m3.outputs[0], memit.inputs["Strength"])
mtr = mt.nodes.new("ShaderNodeBsdfTransparent")
mmix = mt.nodes.new("ShaderNodeMixShader")  # unlit side: the sky shows through, as in daylight
mt.links.new(m2.outputs[0], mmix.inputs["Fac"])
mt.links.new(mtr.outputs[0], mmix.inputs[1])
mt.links.new(memit.outputs[0], mmix.inputs[2])
mout = mt.nodes.new("ShaderNodeOutputMaterial")
mt.links.new(mmix.outputs[0], mout.inputs["Surface"])
c.assign(moon, mm)
MOON_DIR = Vector((SUN_AZ.x, SUN_AZ.y, 0)).normalized()
MOON_DIR.rotate(Matrix.Rotation(math.radians(36), 3, "Z"))  # up and to the left of where the sun will rise
MOON_DIR = Vector((MOON_DIR.x * math.cos(math.radians(13)), MOON_DIR.y * math.cos(math.radians(13)), math.sin(math.radians(13))))

mist, mist_vol = c.volume_box("Mist", (520, 1200, 16), loc=(0, 380, 7.0), density=0.0, color=(0.82, 0.88, 1.0), anisotropy=0.72)

# ── birds ───────────────────────────────────────────────────────────────────
def wing_mesh(side):
    s = side
    verts = [(0.06, 0.0, 0.0), (-0.07, 0.0, 0.0), (0.045, 0.3 * s, 0.025), (-0.09, 0.3 * s, 0.02), (-0.03, 0.5 * s, 0.0), (-0.16, 0.62 * s, -0.02)]
    faces = [(0, 1, 3, 2), (2, 3, 5, 4)] if s > 0 else [(0, 2, 3, 1), (2, 4, 5, 3)]
    me = bpy.data.meshes.new("Wing")
    me.from_pydata(verts, [], faces)
    return me


bird_mat = c.principled("Bird", (0.42, 0.41, 0.4), rough=0.7)
birds = []
brng = random.Random(5)
for i in range(22):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1)
    body = bpy.context.object
    body.name = f"Bird{i}"
    body.scale = (0.32, 0.07, 0.08)
    bpy.ops.object.transform_apply(scale=True)
    c.assign(body, bird_mat)
    wings = []
    for side in (1, -1):
        wo = c.link(bpy.data.objects.new(f"Bird{i}Wing{side}", wing_mesh(side)))
        sol = wo.modifiers.new("Thick", "SOLIDIFY")
        sol.thickness = 0.006
        c.assign(wo, bird_mat)
        wo.parent = body
        wo.location = (0.03, 0.05 * side, 0.015)
        wo.scale = (1.6, 1.6, 1.6)
        wings.append((wo, side))
    group = i % 3
    birds.append({
        "body": body, "wings": wings, "scale": brng.uniform(0.9, 1.25),
        "start": BIRDS[0] + group * 26 + brng.uniform(0, 30),
        "offset": Vector((brng.uniform(-14, 14), brng.uniform(-12, 12) + group * 22, brng.uniform(-4, 4) + group * 3)),
        "speed": brng.uniform(12.0, 14.5), "phase": brng.uniform(0, math.tau), "rate": brng.uniform(2.6, 3.4),
    })
    body.scale = (birds[-1]["scale"],) * 3
FLOCK_FROM, FLOCK_DIR = Vector((-80.0, 70.0, 12.0)), Vector((0.78, 0.62, 0.05)).normalized()  # across, then away into the sunrise


def place_birds(f):
    for b in birds:
        t = (f - b["start"]) / 30.0
        body = b["body"]
        visible = 0 <= t < 14
        body.hide_render = not visible
        for wo, _ in b["wings"]:
            wo.hide_render = not visible
        if not visible:
            body.location = (0, 0, -500)
            continue
        drift = Vector((0, math.sin(t * 0.5 + b["phase"]) * 3.0, math.sin(t * 0.9 + b["phase"]) * 1.2))
        body.location = FLOCK_FROM + b["offset"] + FLOCK_DIR * (b["speed"] * t) + drift
        heading = FLOCK_DIR + Vector((0, math.cos(t * 0.5 + b["phase"]) * 0.08, 0))
        body.rotation_euler = heading.to_track_quat("X", "Z").to_euler()
        body.rotation_euler.x += math.sin(t * 0.5 + b["phase"]) * 0.18  # banking a little
        cycle = (t * b["rate"] / 4.0 + b["phase"]) % 1.0  # flap for three beats, then glide
        flap = math.sin(cycle / 0.75 * 3 * math.tau) * math.radians(38) if cycle < 0.75 else math.radians(6)
        for wo, side in b["wings"]:
            wo.rotation_euler = (flap * side, 0, 0)


# ── compositor: distance haze on land and sea (not the sky), and glow on the sun ─
scene.view_layers[0].use_pass_z = True
ng = bpy.data.node_groups.new("CreationComp", "CompositorNodeTree")
ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
rl = ng.nodes.new("CompositorNodeRLayers")
haze_r = ng.nodes.new("ShaderNodeMapRange")
haze_r.inputs["From Min"].default_value, haze_r.inputs["From Max"].default_value = 80.0, 2600.0
haze_r.interpolation_type = "SMOOTHSTEP"
ng.links.new(rl.outputs["Depth"], haze_r.inputs["Value"])
not_sky = ng.nodes.new("ShaderNodeMath")
not_sky.operation = "LESS_THAN"
ng.links.new(rl.outputs["Depth"], not_sky.inputs[0])
not_sky.inputs[1].default_value = 20000.0
haze_amt = ng.nodes.new("ShaderNodeMath")
haze_amt.operation = "MULTIPLY"
ng.links.new(haze_r.outputs["Result"], haze_amt.inputs[0])
ng.links.new(not_sky.outputs[0], haze_amt.inputs[1])
haze_k = ng.nodes.new("ShaderNodeMath")
haze_k.operation = "MULTIPLY"
haze_k.name = "HazeAmount"
ng.links.new(haze_amt.outputs[0], haze_k.inputs[0])
haze_mix = ng.nodes.new("ShaderNodeMix")
haze_mix.data_type = "RGBA"
haze_mix.name = "Haze"
ng.links.new(haze_k.outputs[0], sock(haze_mix, "Factor"))
ng.links.new(rl.outputs["Image"], sock(haze_mix, "A"))
glare = ng.nodes.new("CompositorNodeGlare")
glare.inputs["Type"].default_value = "Bloom"
for key, val in (("Strength", 0.3), ("Threshold", 3.0), ("Size", 0.65)):
    if key in glare.inputs:
        glare.inputs[key].default_value = val
ng.links.new(sock(haze_mix, "Result", True), glare.inputs["Image"])
gout = ng.nodes.new("NodeGroupOutput")
ng.links.new(glare.outputs["Image"], gout.inputs[0])
scene.compositing_node_group = ng
scene.render.use_compositing = True


# ── the timeline ────────────────────────────────────────────────────────────
def lerp(a, b, t):
    return a + (b - a) * t


def lerp3(a, b, t):
    return tuple(lerp(x, y, t) for x, y in zip(a, b))


SEA_TIME = [0.0]
for f in range(2, FRAMES + 1):  # the sea slows to a stop over the last three seconds
    SEA_TIME.append(SEA_TIME[-1] + (1 / 30.0) * (1 - ease(f, SETTLE, c.ease_in_out)))
WN_ = WN


def before(f):
    pos, aim = hermite(f, 1), hermite(f, 2)
    cam.location = pos
    c.look_at(cam, aim)

    rise = ease(f, LAND, c.ease_in_out)
    if abs(terrain.scale.z - (0.02 + 0.98 * rise)) > 1e-7:  # only touch the land while it moves (keeps it cached)
        terrain.scale.z = 0.02 + 0.98 * rise
        terrain.location.z = -10.0 * (1 - rise)
    land_nodes["WetLine"].outputs[0].default_value = lerp(220.0, 1.0, ease(f, DRY, c.ease_out))
    land_nodes["GreenRadius"].outputs[0].default_value = 1600.0 * ease(f, GREEN, lambda x: c.ease_in_out(x) ** 1.4)
    for time_node, obj in living:
        time_node.outputs[0].default_value = float(f)
        obj.update_tag()

    elev = SUN_ELEV(f)
    light_elev = max(elev, 0.8)
    ld = sun_dir(light_elev)
    for k, v in zip("XYZ", ld):
        WN_["LightDir"].inputs[k].default_value = v
    sky.sun_elevation = math.radians(elev)
    sky.sun_rotation = SUN_ROT
    burst = ease(f, LIGHT, c.ease_out)
    glow = burst * (1 - 0.7 * ease(f, SKY)) * (1 - ease(f, PHOTO))
    WN_["Glow"].outputs[0].default_value = glow
    WN_["CoreExp"].outputs[0].default_value = lerp(60000.0, 1400.0, burst)  # a pinpoint that opens out
    WN_["Halo"].outputs[0].default_value = ease(f, (LIGHT[0] + 25, LIGHT[1] + 30)) * (1 - 0.65 * ease(f, (LIGHT[1], SKY[1]))) * (1 - 0.5 * ease(f, SUN))
    WN_["Core"].outputs[0].default_value = 1.0 - 0.9 * ease(f, (LIGHT[1] - 10, SKY[1]))  # the first light settles into a dawn glow
    WN_["Deep"].outputs[0].default_value = 0.5 * (1 - ease(f, SKY))
    dawn = ease(f, SKY)  # the sky forms; twilight skies are dim, so they are lifted until the sun is up
    lift = lerp(3.5, 0.3, ease(f, (SUN[0], SUN[0] + 150)))  # twilight is lifted; the risen sky is matched to the photograph
    WN_["SkyAmount"].outputs[0].default_value = (0.012 + 0.988 * dawn) * lift * (1 - ease(f, PHOTO))
    WN_["Stars"].outputs[0].default_value = ease(f, STARS) * (1 - ease(f, STARS_OUT))
    WN_["PhotoAmount"].outputs[0].default_value = 0.8 * ease(f, PHOTO)
    WN_["PhotoMap"].inputs["Rotation"].default_value = photo_rotation(elev)

    up = ease(f, (SUN[0] + 20, SUN[1]))
    sun.data.energy = lerp(0.0, 0.45, ease(f, LIGHT)) + 2.6 * up
    sun.data.color = lerp3((1.0, 0.82, 0.62), (1.0, 0.8, 0.6), up)
    sun.rotation_euler = (-ld).to_track_quat("-Z", "Y").to_euler()
    sun_disc.location = pos + sun_dir(elev) * 6000.0
    sun_emit.inputs["Strength"].default_value = lerp(30.0, 120.0, up) * ease(f, (SUN[0], SUN[0] + 40))
    sun_emit.inputs["Color"].default_value = (*lerp3((1.0, 0.42, 0.16), (1.0, 0.8, 0.55), up), 1)

    moon.location = pos + MOON_DIR * 6000.0
    sd = sun_dir(elev)
    for k, v in zip("XYZ", sd):
        mlight.inputs[k].default_value = v
    mamt.outputs[0].default_value = ease(f, STARS) * (1 - ease(f, (STARS_OUT[0], PHOTO[1])))

    mist_vol.inputs["Density"].default_value = 0.008 * (1 - ease(f, SKY))
    mist.hide_render = f > SKY[1]

    om.time = SEA_TIME[f - 1] * 1.1
    ripples.inputs["W"].default_value = SEA_TIME[f - 1] * 0.25
    haze_k.inputs[1].default_value = lerp(0.25, 0.5, dawn) - 0.18 * ease(f, PHOTO)
    haze_colour = lerp3((0.02, 0.025, 0.04), (0.78, 0.68, 0.58), ease(f, (SKY[0], SUN[1])))
    sock(haze_mix, "B").default_value = (*haze_colour, 1)
    place_birds(f)
    bpy.context.view_layer.update()


c.render(scene, opts, before=before, label="b6_creation")
