"""B4 — From a Seed: a glowing seed in dark soil; a tree grows out of it branch by branch,
leaves spring open along the branches, and golden blossoms light up at the tips.
Shows: procedural growth (curves revealed along their length), hundreds of timed leaves, glow."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

import common as c  # noqa: E402

FRAMES = 205
opts = c.args()
scene = c.reset(seed=41)
c.setup_render(scene, FRAMES, opts, samples=64, look="Punchy", exposure=0.2)
rng = random.Random(41)
ROOT = Vector((-3.1, 0.0, 0.0))  # the tree stands left of centre; the title lives on the right

# ── sky: deep teal at the horizon to near-black above ───────────────────────
w = c.world(scene, (0, 0, 0), 1.0)
nt = w.node_tree
tc = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
nt.links.new(tc.outputs["Generated"], sep.inputs[0])
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.0, (0.08, 0.17, 0.19, 1)
ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.3, (0.006, 0.01, 0.016, 1)
ramp.color_ramp.elements.new(0.08).color = (0.03, 0.07, 0.085, 1)
nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], nt.nodes["Background"].inputs["Color"])


def mat_bark():
    m = bpy.data.materials.new("Bark")
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    tcn = t.nodes.new("ShaderNodeTexCoord")
    n = t.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 14
    n.inputs["Detail"].default_value = 8
    mp = t.nodes.new("ShaderNodeMapping")  # stretch the noise along the branches into bark grain
    mp.inputs["Scale"].default_value = (1, 1, 0.25)
    t.links.new(tcn.outputs["Object"], mp.inputs["Vector"])
    t.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    r = t.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = (0.05, 0.032, 0.022, 1)
    r.color_ramp.elements[1].color = (0.2, 0.13, 0.085, 1)
    t.links.new(n.outputs["Fac"], r.inputs["Fac"])
    t.links.new(r.outputs["Color"], b.inputs["Base Color"])
    bump = t.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    t.links.new(n.outputs["Fac"], bump.inputs["Height"])
    t.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.85
    return m


def mat_leaf():
    m = bpy.data.materials.new("Leaf")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    info = t.nodes.new("ShaderNodeObjectInfo")
    r = t.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = (0.05, 0.16, 0.03, 1)
    r.color_ramp.elements[1].color = (0.32, 0.5, 0.09, 1)
    t.links.new(info.outputs["Random"], r.inputs["Fac"])
    p = t.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Roughness"].default_value = 0.45
    t.links.new(r.outputs["Color"], p.inputs["Base Color"])
    tr = t.nodes.new("ShaderNodeBsdfTranslucent")
    t.links.new(r.outputs["Color"], tr.inputs["Color"])
    mix = t.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = 0.35
    t.links.new(p.outputs[0], mix.inputs[1])
    t.links.new(tr.outputs[0], mix.inputs[2])
    o = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(mix.outputs[0], o.inputs["Surface"])
    return m


bark, leaf_mat = mat_bark(), mat_leaf()
bloom_mat = c.principled("Blossom", (1.0, 0.8, 0.22), rough=0.45, emission=(1.0, 0.7, 0.2), strength=0.0)

# ── soil mound and the seed ─────────────────────────────────────────────────
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1, location=(ROOT.x, 0, -0.62))
mound = bpy.context.object
mound.scale = (3.4, 2.6, 0.75)
tex = bpy.data.textures.new("Clods", "CLOUDS")
tex.noise_scale = 0.18
d = mound.modifiers.new("Clods", "DISPLACE")
d.texture, d.strength = tex, 0.06
mound.modifiers.new("Smooth", "SUBSURF").levels = 1
c.assign(mound, c.principled("Soil", (0.02, 0.014, 0.011), rough=1.0, spec=0.2))
d.strength = 0.1
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085, location=(ROOT.x, 0, 0.07))
seed = bpy.context.object
bpy.ops.mesh.primitive_circle_add(vertices=128, radius=600, fill_type="NGON", location=(ROOT.x, 0, -0.03))
field = bpy.context.object
field_mat = c.principled("Field", (0.014, 0.012, 0.01), rough=1.0, spec=0.15)
ft = field_mat.node_tree  # the field fades out with distance, so it melts into the horizon glow
cam_data = ft.nodes.new("ShaderNodeCameraData")
fade = ft.nodes.new("ShaderNodeMapRange")
fade.inputs["From Min"].default_value = 9
fade.inputs["From Max"].default_value = 30
ft.links.new(cam_data.outputs["View Z Depth"], fade.inputs["Value"])
clear = ft.nodes.new("ShaderNodeBsdfTransparent")
fmix = ft.nodes.new("ShaderNodeMixShader")
ft.links.new(fade.outputs["Result"], fmix.inputs["Fac"])
ft.links.new(ft.nodes["Principled BSDF"].outputs[0], fmix.inputs[1])
ft.links.new(clear.outputs[0], fmix.inputs[2])
ft.links.new(fmix.outputs[0], ft.nodes["Material Output"].inputs["Surface"])
field_mat.surface_render_method = "BLENDED"  # smooth fade (dithered transparency left grain on the horizon)
c.assign(field, field_mat)
seed.scale = (1, 0.8, 1.25)
seed_mat = c.principled("Seed", (0.6, 0.42, 0.18), rough=0.3, emission=(1.0, 0.7, 0.3), strength=0.0)
c.assign(seed, seed_mat)
seed_light = c.light("POINT", (ROOT.x, -0.05, 0.2), 0.0, color=(1.0, 0.68, 0.32), size=0.08, name="SeedGlow")

# ── the tree: recursive branches with growth timing ─────────────────────────
LEADER_AT = 0.9  # where along a branch its leading shoot sets off
GROW_START = 36  # the seed glows alone for about a second first
FRAMES_PER_M = 26.0
branches = []  # (points, radii, t0, dur, depth)


def ease_inv(f):
    """Time fraction at which an ease-out(3) growth reaches length fraction f."""
    return 1 - (1 - f) ** (1 / 3)


def branch_points(start, direction, length, bend_seed):
    pts = [start.copy()]
    d = direction.normalized()
    r = random.Random(bend_seed)
    seg = 4
    for i in range(seg):
        d = (d + Vector((r.uniform(-0.18, 0.18), r.uniform(-0.12, 0.12), r.uniform(-0.05, 0.12)))).normalized()
        pts.append(pts[-1] + d * (length / seg))
    return pts


def at(pts, f):
    """Point and tangent at length fraction f along a polyline."""
    lens = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    total, target = sum(lens), sum(lens) * f
    for i, L in enumerate(lens):
        if target <= L or i == len(lens) - 1:
            u = min(1.0, target / L) if L else 0
            return pts[i].lerp(pts[i + 1], u), (pts[i + 1] - pts[i]).normalized()
        target -= L
    return pts[-1], (pts[-1] - pts[-2]).normalized()


def grow(start, direction, length, radius, depth, t0):
    pts = branch_points(start, direction, length, rng.randint(0, 10**6))
    dur = length * FRAMES_PER_M * (1 + 0.15 * depth)
    radii = [radius * (1 - 0.42 * i / (len(pts) - 1)) for i in range(len(pts))]
    branches.append((pts, radii, t0, dur, depth))
    if depth >= 5 or radius < 0.008:
        return
    n_side = 3 if depth == 0 else (2 if depth < 3 else rng.choice((1, 2)))
    first = rng.choice((-1, 1))
    kids = [(LEADER_AT, 0)] + [(rng.uniform(0.42, 0.82), first * (-1) ** k) for k in range(n_side)]
    for f, side in kids:
        p, tangent = at(pts, f)
        if side == 0:  # the leader carries on (from just before the tip, so the join stays smooth)
            ndir = (tangent + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.15, 0.15), 0.04))).normalized()
            scale = 0.76
        else:
            spread = math.radians(rng.uniform(40, 66))
            # spread across the screen (rotate about the depth axis), with a little depth variety
            axis = Vector((0, 1, 0)) - tangent * tangent.dot(Vector((0, 1, 0)))
            axis = axis.normalized() if axis.length > 1e-3 else Vector((0, 1, 0))
            axis = Quaternion(tangent, math.radians(rng.uniform(-40, 40))) @ axis
            q = Quaternion(axis, spread * side)
            ndir = (q @ tangent)
            out = Vector((p.x - ROOT.x, p.y - ROOT.y, 0))
            out = out.normalized() if out.length > 1e-3 else Vector((side, 0, 0))
            ndir = (ndir + out * 0.35 + Vector((0, 0, 0.1 if depth < 2 else -0.02))).normalized()
            scale = rng.uniform(0.6, 0.74)
        rad_here = radius * (1 - 0.42 * f) * (0.86 if side == 0 else 0.72)
        grow(p, ndir, length * scale, rad_here, depth + 1, t0 + dur * ease_inv(min(f, 0.999)))


grow(ROOT + Vector((0, 0, 0.04)), Vector((0.06, 0.04, 1)), 1.05, 0.1, 0, GROW_START)

taper_cu = bpy.data.curves.new("Taper", "CURVE")
taper_cu.dimensions = "2D"
tsp = taper_cu.splines.new("BEZIER")
tsp.bezier_points.add(1)
tsp.bezier_points.add(1)
for bp, co in zip(tsp.bezier_points, ((0, 1, 0), (0.8, 1, 0), (1, 0.3, 0))):  # only the last stretch narrows: a pointed growing tip
    bp.co = co
    bp.handle_left_type = bp.handle_right_type = "VECTOR"
taper_obj = c.link(bpy.data.objects.new("Taper", taper_cu))
taper_obj.hide_render = True
for i, (pts, radii, t0, dur, depth) in enumerate(branches):
    cu = bpy.data.curves.new(f"Branch{i}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_mode = "ROUND"
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 3 if depth < 3 else 2
    cu.use_fill_caps = True
    cu.bevel_factor_mapping_end = "SPLINE"
    cu.taper_object = taper_obj  # mapped onto the grown part, so a growing tip is always pointed
    cu.taper_radius_mode = "MULTIPLY"
    cu.use_map_taper = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p
        bp.radius = r
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    sp.resolution_u = 10
    obj = c.link(bpy.data.objects.new(f"Branch{i}", cu))
    obj.data.materials.append(bark)
    c.key_path(cu, "bevel_factor_end", [(1, 0.0), (int(t0), 0.0)] + [(int(t0) + k, c.ease_out(k / dur, 3)) for k in range(1, int(dur) + 2, 2)])

# ── leaves: one shared leaf mesh, hundreds of timed copies ──────────────────
bm = bmesh.new()
outline = []
for k in range(13):
    y = k / 12
    wdt = 0.36 * math.sin(math.pi * y) ** 0.85
    outline.append((y, wdt))
centre = [bm.verts.new((0, y, 0.0)) for y, _ in outline]
left = [bm.verts.new((-wdt, y, 0.06 * wdt)) for y, wdt in outline]
right = [bm.verts.new((wdt, y, 0.06 * wdt)) for y, wdt in outline]
for k in range(12):
    bm.faces.new((centre[k], centre[k + 1], left[k + 1], left[k]))
    bm.faces.new((centre[k], right[k], right[k + 1], centre[k + 1]))
leaf_mesh = bpy.data.meshes.new("LeafMesh")
bm.to_mesh(leaf_mesh)
bm.free()
leaf_mesh.materials.append(leaf_mat)
fb = bmesh.new()
for k in range(4):
    petal = bmesh.ops.create_icosphere(fb, subdivisions=2, radius=1.0)
    ang = k * math.pi / 2
    for v in petal["verts"]:
        x, y, z = v.co.x * 0.42, v.co.y * 0.62 + 0.62, v.co.z * 0.12
        v.co = (x * math.cos(ang) - y * math.sin(ang), x * math.sin(ang) + y * math.cos(ang), z + 0.06 * (y ** 2))
centre_v = bmesh.ops.create_icosphere(fb, subdivisions=2, radius=0.22)
bud_mesh = bpy.data.meshes.new("Blossom")
fb.to_mesh(bud_mesh)
fb.free()
bud_mesh.materials.append(bloom_mat)


def pop(obj, frame, size, frames=14):
    """Springs a leaf open: 0 → overshoot → settle (baked keys)."""
    obj.scale = (0, 0, 0)
    obj.keyframe_insert("scale", frame=max(1, frame - 1))
    for k in range(0, frames + 1, 2):
        t = k / frames
        s = size * (1 - math.exp(-5.5 * t) * math.cos(9.0 * t)) if k < frames else size
        obj.scale = (s, s, s)
        obj.keyframe_insert("scale", frame=frame + k)


leaf_count = bud_count = 0
for pts, radii, t0, dur, depth in branches:
    if depth < 2:
        continue
    n = 4 if depth == 2 else 7
    for j in range(n):
        f = rng.uniform(0.35, 1.0)
        p, tangent = at(pts, f)
        side = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.2, 0.6))).normalized()
        yaxis = (tangent * 0.35 + side).normalized()
        zaxis = Vector((rng.uniform(-0.3, 0.3), -0.55, 1)).normalized()
        xaxis = yaxis.cross(zaxis).normalized()
        zaxis = xaxis.cross(yaxis).normalized()
        rot = Matrix((xaxis, yaxis, zaxis)).transposed().to_quaternion()
        leaf = c.link(bpy.data.objects.new("Leaf", leaf_mesh))
        leaf.location = p
        leaf.rotation_mode = "QUATERNION"
        leaf.rotation_quaternion = rot
        pop(leaf, int(t0 + dur * ease_inv(min(f, 0.99))) + rng.randint(2, 9), rng.uniform(0.14, 0.22))
        leaf_count += 1
    if depth >= 4 and rng.random() < 0.6:  # blossoms at the outer tips, last of all
        tip, _ = at(pts, 1.0)
        bud = c.link(bpy.data.objects.new("Blossom", bud_mesh))
        bud.location = tip
        bud.rotation_euler = (rng.uniform(-0.9, 0.9) + 1.2, rng.uniform(-0.6, 0.6), rng.uniform(0, math.tau))
        pop(bud, int(t0 + dur) + rng.randint(8, 20), rng.uniform(0.028, 0.06), frames=12)
        bud_count += 1
last_growth = max(t0 + dur for _, _, t0, dur, _ in branches)
print(f"SHOWCASE tree: {len(branches)} branches, {leaf_count} leaves, {bud_count} blossoms, growth ends at frame {last_growth:.0f}", flush=True)

# far mist so the dark field melts into the horizon glow instead of ending in a black band
_, mist = c.volume_box("FarMist", (900, 500, 30), (ROOT.x, 280, 14), density=0.003, color=(0.55, 0.8, 0.85), anisotropy=0.2)
mist.inputs["Emission Color"].default_value = (0.1, 0.22, 0.24, 1)
mist.inputs["Emission Strength"].default_value = 0.004

# ── light ──────────────────────────────────────────────────────────────────
key = c.light("AREA", (ROOT.x - 4, -5, 6), 0.0, color=(1.0, 0.82, 0.62), size=4, target=(ROOT.x, 0, 1.8), name="Key")
rim = c.light("AREA", (ROOT.x + 3, 5, 4), 0.0, color=(0.55, 0.75, 1.0), size=5, target=(ROOT.x, 0, 1.6), name="Rim")
c.key_path(key.data, "energy", c.sample(lambda f: 1400 * (0.3 + 0.7 * c.ease_in_out(c.window(f, 20, 100))), FRAMES, 4))
c.key_path(rim.data, "energy", c.sample(lambda f: 2200 * c.ease_in_out(c.window(f, 20, 110)), FRAMES, 4))
c.key_path(seed_mat.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"], "default_value",
           c.sample(lambda f: 9 * c.ease_in_out(c.window(f, 1, 26)) * (1 - 0.65 * c.ease_in_out(c.window(f, 60, 130))), FRAMES, 2))
c.key_path(seed_light.data, "energy", c.sample(lambda f: 90 * c.ease_in_out(c.window(f, 1, 26)) * (1 - 0.55 * c.ease_in_out(c.window(f, 60, 130))), FRAMES, 2))
c.key_path(bloom_mat.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"], "default_value",
           c.sample(lambda f: 2.6 * c.ease_in_out(c.window(f, last_growth, last_growth + 30)), FRAMES, 2))

# ── camera: low, slow push and drift that eases to a stop ───────────────────
cam_a, cam_b = Vector((ROOT.x + 0.45, -2.2, 0.42)), Vector((-0.5, -8.3, 1.25))
aim_a, aim_b = Vector((ROOT.x, 0, 0.2)), Vector((-0.5, 0, 1.8))
cam = c.camera(cam_a, aim_a, lens=24)
for f in list(range(1, FRAMES + 1, 3)) + [FRAMES]:
    k = c.ease_in_out(c.window(f, 24, 192))
    cam.location = cam_a.lerp(cam_b, k)
    c.look_at(cam, aim_a.lerp(aim_b, k))
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

c.bloom(scene, strength=0.45, threshold=1.0, size=0.6)
c.render(scene, opts, label="b4_seed")
