"""B1 — The Light Shines: light rises behind a cross-shaped window in a dark stone
chapel and falls through haze as rays; dust drifts in the beam and comes to rest.
Shows: EEVEE volumetric light shafts, procedural stone, light-driven storytelling."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import common as c  # noqa: E402

FRAMES = 180
opts = c.args()
scene = c.reset(seed=11)
c.setup_render(scene, FRAMES, opts, samples=64, look="Punchy", exposure=0.6)
c.world(scene, (0.0, 0.0, 0.0), 0.0)


def stone_material(name, base, tiles=False, scale=0.6, wall=False, brick_scale=0.36):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    coords = tc.outputs["Object"]
    if wall:  # lay the 2D block pattern on the back wall (x, z) instead of the floor (x, y)
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Rotation"].default_value = (math.radians(90), 0, 0)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        coords = mp.outputs["Vector"]
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 10
    noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(coords, noise.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*[x * 0.55 for x in base], 1)
    ramp.color_ramp.elements[1].color = (*base, 1)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    color_out = ramp.outputs["Color"]
    height = noise.outputs["Fac"]
    if tiles:
        brick = nt.nodes.new("ShaderNodeTexBrick")
        brick.inputs["Scale"].default_value = brick_scale
        brick.inputs["Mortar Size"].default_value = 0.006
        brick.inputs["Mortar Smooth"].default_value = 0.6
        brick.inputs["Color1"].default_value = (1, 1, 1, 1)
        brick.inputs["Color2"].default_value = (0.86, 0.84, 0.8, 1)
        brick.inputs["Mortar"].default_value = (0.55, 0.53, 0.5, 1)
        nt.links.new(coords, brick.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(ramp.outputs["Color"], mix.inputs["A"])
        nt.links.new(brick.outputs["Color"], mix.inputs["B"])
        color_out = mix.outputs["Result"]
        height = brick.outputs["Fac"]
    nt.links.new(height, bump.inputs["Height"])
    nt.links.new(color_out, b.inputs["Base Color"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.86
    return m


# ── the room: a hollow stone box with a cross cut through the back wall ─────
WALL_Y = 7.0
WIN_X, WIN_Z = 4.2, 3.9  # cross window centre (right of frame; the title lives on the left)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -2.4, 7))
room = bpy.context.object
room.name = "Room"
room.scale = (40, 2 * WALL_Y + 5.3, 15.2)  # back wall 0.25 m thick: a thin reveal round the cross
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -2.4, 7))
inner = bpy.context.object
inner.scale = (38, 2 * WALL_Y + 4.8, 14)
cutters = [inner]
for tag, (sx, sz, oz) in (("V", (0.62, 4.6, 0.0)), ("H", (2.7, 0.62, 0.95))):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(WIN_X, WALL_Y, WIN_Z + oz))
    cut = bpy.context.object
    cut.scale = (sx, 3.0, sz)
    cutters.append(cut)
for i, cut in enumerate(cutters):
    mod = room.modifiers.new(f"Cut{i}", "BOOLEAN")
    mod.object = cut
    mod.operation = "DIFFERENCE"
bpy.context.view_layer.objects.active = room
for m in list(room.modifiers):
    bpy.ops.object.modifier_apply(modifier=m.name)
for cut in cutters:
    bpy.data.objects.remove(cut, do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
room.select_set(True)
bpy.context.view_layer.objects.active = room
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
c.assign(room, stone_material("Stone", (0.36, 0.3, 0.25), tiles=True, scale=0.9, wall=True, brick_scale=0.5))

bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.01))
floor = bpy.context.object
floor.scale = (38, 2 * WALL_Y + 4.8, 1)
floor.location.y = -2.4
bpy.context.view_layer.objects.active = floor
bpy.ops.object.select_all(action='DESELECT')
floor.select_set(True)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
c.assign(floor, stone_material("FloorStone", (0.30, 0.26, 0.22), tiles=True, scale=1.4))

# Glowing sky behind the window (only seen through the cross)
bpy.ops.mesh.primitive_plane_add(size=1, location=(WIN_X + 2, WALL_Y + 6, WIN_Z + 3), rotation=(math.radians(90), 0, 0))
sky = bpy.context.object
sky.scale = (40, 30, 1)
sky_mat = c.emissive("Sky", (1.0, 0.82, 0.56), 0.0)
c.assign(sky, sky_mat)
sky.visible_shadow = False

# ── light: a sun behind the wall; the only way in is through the cross ──────
sun = c.light("SUN", (WIN_X, WALL_Y + 4, 12), 0.0, color=(1.0, 0.78, 0.5), size=math.radians(0.6), name="Sun")
travel = Vector((-0.75, -0.8, -0.85)).normalized()  # final light: toward the camera, left and down
early = Vector((-0.95, -0.85, -0.55)).normalized()  # dawn: lower and further left, so the patch starts far off
sun.rotation_euler = travel.to_track_quat("-Z", "Y").to_euler()
fill = c.light("AREA", (-4, -2, 10), 0.0, color=(0.45, 0.55, 0.82), size=14, target=(0, 4, 2), name="Fill")
haze, haze_node = c.volume_box("Haze", (37.6, 2 * WALL_Y + 4.4, 13.6), (0, -2.4, 7), density=0.0, color=(1.0, 0.95, 0.88), anisotropy=0.65)

# ── dust: one mesh of tiny motes; a shape key carries each along its drift ──
rng = random.Random(5)
bm = bmesh.new()
drifts = []
beam_origin = Vector((WIN_X, WALL_Y - 0.4, WIN_Z))
side = travel.cross(Vector((0, 0, 1))).normalized()
up = side.cross(travel).normalized()
for i in range(460):
    if i < 380:  # most of the dust hangs in the beam, where it catches the light
        along = rng.uniform(1.8, 6.2)
        p = beam_origin + travel * along + side * rng.gauss(0, 0.55) + up * rng.gauss(0, 0.55)
    else:
        p = Vector((rng.uniform(-3, 7), rng.uniform(-1, 4.5), rng.uniform(0.4, 2.4)))
    drift = Vector((rng.uniform(-0.3, 0.12), rng.uniform(-0.15, 0.15), rng.uniform(-0.22, 0.1)))
    res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rng.uniform(0.006, 0.016))
    for v in res["verts"]:
        v.co += p
        drifts.append(drift)
motes = bpy.data.meshes.new("Motes")
bm.to_mesh(motes)
bm.free()
mote_obj = c.link(bpy.data.objects.new("Motes", motes))
mote_obj.shape_key_add(name="Basis")
drifted = mote_obj.shape_key_add(name="Drift")
for i, v in enumerate(motes.vertices):
    drifted.data[i].co = v.co + drifts[i]
c.assign(mote_obj, c.principled("Mote", (0.45, 0.42, 0.38), rough=0.3, emission=(1.0, 0.8, 0.55), strength=0.25))

# ── camera: a slow push toward the light that eases to a stop ───────────────
start, end = Vector((-1.1, -WALL_Y - 3.2, 3.1)), Vector((-0.25, -WALL_Y + 0.3, 2.8))
aim0, aim1 = Vector((0.9, WALL_Y, 2.4)), Vector((1.1, WALL_Y, 2.3))
cam = c.camera(start, aim0, lens=19)


def light_up(f):
    return c.ease_in_out(c.window(f, 6, 100))


def push(f):
    return c.ease_in_out(c.window(f, 1, 160))


c.key_path(sun.data, "energy", c.sample(lambda f: 34.0 * light_up(f), FRAMES, 3))
c.key_path(fill.data, "energy", c.sample(lambda f: 260 + 1100 * light_up(f), FRAMES, 6))
c.key_path(sky_mat.node_tree.nodes["Emission"].inputs["Strength"], "default_value", c.sample(lambda f: 7 * light_up(f), FRAMES, 3))
c.key_path(haze_node.inputs["Density"], "default_value", c.sample(lambda f: 0.05 + 0.035 * light_up(f), FRAMES, 6))
c.key_path(drifted, "value", c.sample(lambda f: c.ease_out(c.window(f, 1, 170), 2), FRAMES, 5))
sun.rotation_mode = "QUATERNION"
for f in list(range(1, FRAMES + 1, 3)) + [FRAMES]:
    k_sun = c.ease_in_out(c.window(f, 6, 120))
    sun.rotation_quaternion = early.lerp(travel, k_sun).normalized().to_track_quat("-Z", "Y")
    sun.keyframe_insert("rotation_quaternion", frame=f)
for f in list(range(1, FRAMES + 1, 4)) + [FRAMES]:
    k = push(f)
    cam.location = start.lerp(end, k)
    c.look_at(cam, aim0.lerp(aim1, k))
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

c.bloom(scene, strength=0.3, threshold=1.4, size=0.5)
c.render(scene, opts, label="b1_light")
