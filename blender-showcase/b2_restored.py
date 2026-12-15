"""B2 — Restored: scattered stones lie on bare earth; they rise and fly back into an arch that frames
the sunrise, and as they do a meadow grows outward from the arch and wildflowers spring up, moving in
a gentle breeze. A real rigid-body collapse played in reverse. Rendered in Cycles with scanned stone and
earth (Poly Haven, CC0) and a photographed sunrise sky; the morning haze clears as the arch is restored.
Needs: npm run showcase:assets (medieval_blocks_03, forest_ground_04, spruit_sunrise)."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import common as c  # noqa: E402
import meadow  # noqa: E402

SIM_END = 230  # forward simulation (slowed): still arch 1-9, blast 10-24, fall and settle
HOLD_RUBBLE = 22  # output frames on the still rubble before the rewind starts
POST_LOCK = 96  # output frames after the keystone locks: flowers spring up, the breeze settles
opts = c.args()
scene = c.reset(seed=23)
c.setup_render(scene, 300, opts, samples=128, look="Punchy", exposure=-0.55, engine="CYCLES")
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 3
rng = random.Random(23)

# ── camera: starts high and back over bare earth, sinks to grass level as the meadow grows ─
cam_from, cam_to = Vector((-3.6, -22.5, 2.3)), Vector((-1.0, -15.6, 0.78))
aim_from, aim_to = Vector((0.0, 0.0, 1.7)), Vector((0.0, 0.0, 1.38))
cam = c.camera(cam_from, aim_from, lens=21)

# ── sky: photographed sunrise (power lines removed), turned and tilted so the sun sits in the arch,
# about 3.5 degrees higher than in the photograph ─
SKY = c.clean_sky("spruit_sunrise", above_deg=5.5, u_range=(0.62, 1.0))
e_old, sun_h = c.hdri_sun(SKY)
e_new = e_old + math.radians(3.5)
world, env, sky_bg = c.hdri_world(scene, SKY)
view = aim_to - cam_to
view.z = 0
view.normalize()
d_new = Vector((view.x * math.cos(e_new), view.y * math.cos(e_new), math.sin(e_new)))
d_old = Vector((view.x * math.cos(e_old), view.y * math.cos(e_old), math.sin(e_old)))
tilt = d_new.rotation_difference(d_old).to_matrix()
turn = Matrix.Rotation(c.turn_sky_toward(sun_h, view), 3, "Z")
world.node_tree.nodes["Mapping"].inputs["Rotation"].default_value = (turn @ tilt).to_euler("XYZ")
sun = c.light("SUN", (0, 0, 10), 1.3, color=(1.0, 0.76, 0.5), size=math.radians(0.8), name="Sun")
sun.rotation_euler = (-d_new).to_track_quat("-Z", "Y").to_euler()
print(f"SHOWCASE sun elevation {math.degrees(e_new):.1f} deg", flush=True)
# soft light bouncing off the meadow behind the camera: lifts the shaded stone faces so their texture reads
bounce = c.light("AREA", (cam_to.x - 2, cam_to.y - 10, 4.0), 2600, color=(1.0, 0.9, 0.74), size=16, target=(0, 0, 2.4), name="Bounce")
bounce.visible_camera = False

# ── materials: weathered stone blocks (warmed to sandstone) and earth with real relief ─
stone = c.pbr("Stone", "medieval_blocks_03", scale=4.0, disp=0.035, bump=1.4, tint=(1.35, 1.1, 0.8), wear=True, lumps=0.012)
earth = c.pbr("Earth", "forest_ground_04", scale=2.4, disp=0.1, randomize=False, tint=(1.0, 0.9, 0.78), bump=1.2)

# visible ground: flat around the arch (the stones land there), gently rolling further out
bpy.ops.mesh.primitive_grid_add(x_subdivisions=280, y_subdivisions=280, size=140, location=(0, 18, 0))
ground = bpy.context.object
ground.name = "Ground"
vg = ground.vertex_groups.new(name="Roll")
for v in ground.data.vertices:
    r = (ground.matrix_world @ v.co).length
    vg.add([v.index], c.smooth((r - 12) / 14), "REPLACE")
roll_tex = bpy.data.textures.new("Rolling", "CLOUDS")
roll_tex.noise_scale = 7.0
roll = ground.modifiers.new("Rolling", "DISPLACE")
roll.texture, roll.strength, roll.mid_level, roll.vertex_group = roll_tex, 1.4, 0.45, "Roll"
c.assign(ground, earth)
c.fine_detail(ground, pixel=2.4)

bpy.ops.mesh.primitive_plane_add(size=900, location=(0, 0, 0))  # flat physics floor, never rendered
floor = bpy.context.object
floor.hide_render = True

# ── the arch: two piers of blocks and a ring of wedge stones ────────────────
R_IN, R_OUT, DEPTH, SPRING = 1.75, 2.6, 1.0, 3.0
blocks = []


def add_mesh(name, verts, faces, loc):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    obj = c.link(bpy.data.objects.new(name, me))
    obj.location = loc
    c.assign(obj, stone)
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width, bev.segments = 0.02, 3
    return obj


def box(name, cx, cz, sx, sz, sy=DEPTH):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    v = [(x, y, z) for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return add_mesh(name, v, f, (cx, 0, cz))


COURSES = 6
COURSE = SPRING / COURSES
for side in (-1, 1):
    cx = side * (R_IN + R_OUT) / 2
    for i in range(COURSES):
        blocks.append(box(f"Pier{side}_{i}", cx, COURSE * i + COURSE / 2, R_OUT - R_IN - 0.006, COURSE - 0.006))
N = 13
for i in range(N):
    a0 = math.pi * i / N + 0.0025
    a1 = math.pi * (i + 1) / N - 0.0025
    mid = (a0 + a1) / 2
    centre = Vector((math.cos(mid) * (R_IN + R_OUT) / 2, 0, SPRING + math.sin(mid) * (R_IN + R_OUT) / 2))
    verts = []
    for a in (a0, a1):
        for r in (R_IN, R_OUT):
            for y in (-DEPTH / 2, DEPTH / 2):
                verts.append(Vector((math.cos(a) * r, y, SPRING + math.sin(a) * r)) - centre)
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    blocks.append(add_mesh(f"Voussoir{i}", [tuple(v) for v in verts], faces, centre))

# ── physics (slowed, so the rewind is graceful) ─────────────────────────────
bpy.ops.rigidbody.world_add()
rbw = scene.rigidbody_world
rbw.substeps_per_frame = 20
rbw.solver_iterations = 30
rbw.time_scale = 0.6
rbw.point_cache.frame_start, rbw.point_cache.frame_end = 1, SIM_END
bpy.ops.object.select_all(action="DESELECT")
floor.select_set(True)
bpy.context.view_layer.objects.active = floor
bpy.ops.rigidbody.object_add(type="PASSIVE")
floor.rigid_body.friction = 1.0
floor.rigid_body.collision_shape = "BOX"
for b in blocks:
    bpy.ops.object.select_all(action="DESELECT")
    b.select_set(True)
    bpy.context.view_layer.objects.active = b
    bpy.ops.rigidbody.object_add(type="ACTIVE")
    rb = b.rigid_body
    rb.collision_shape = "CONVEX_HULL" if b.name.startswith("Voussoir") else "BOX"
    rb.mass = rng.uniform(0.8, 1.3)
    rb.friction = 1.0
    rb.restitution = 0.06
    rb.use_deactivation = True
    rb.deactivate_linear_velocity, rb.deactivate_angular_velocity = 0.25, 0.4
    for f, lin, ang in ((84, 0.15, 0.55), (132, 0.9, 0.97)):  # after landing, damping rises so rocking wedges stop
        rb.linear_damping, rb.angular_damping = lin, ang
        rb.keyframe_insert("linear_damping", frame=f)
        rb.keyframe_insert("angular_damping", frame=f)
    rb.collision_margin = 0.002
    rb.kinematic = True  # held perfectly still until the blast
    rb.keyframe_insert("kinematic", frame=9)
    rb.kinematic = False
    rb.keyframe_insert("kinematic", frame=10)
    c.fine_detail(b, pixel=1.8)

blast = c.link(bpy.data.objects.new("Blast", None))
blast.location = (0.15, 1.3, 1.8)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = blast
blast.select_set(True)
bpy.ops.object.forcefield_toggle()
blast.field.type = "FORCE"
blast.field.shape = "POINT"
blast.field.falloff_type = "SPHERE"
blast.field.use_max_distance = True
blast.field.distance_max = 10
for f, v in ((9, 0), (10, 0), (13, 2000), (18, 1000), (24, 0)):
    blast.field.strength = v
    blast.field.keyframe_insert("strength", frame=f)

motion, prev = [], None
for f in range(1, SIM_END + 1):
    scene.frame_set(f)
    now = [b.matrix_world.translation.copy() for b in blocks]
    motion.append(max((n - p).length for n, p in zip(now, prev)) if prev else 0.0)
    prev = now
SETTLED = SIM_END
while SETTLED > 30 and motion[SETTLED - 1] < 0.03:
    SETTLED -= 1
SETTLED = min(SIM_END, SETTLED + 4)
LOCK = HOLD_RUBBLE + SETTLED  # output frame where the last stone settles into the arch
FRAMES = LOCK + POST_LOCK
scene.frame_end = FRAMES
print(f"SHOWCASE rubble at rest from sim frame {SETTLED}; arch locks at {LOCK}; film is {FRAMES} frames", flush=True)

# ── the meadow: grass spreads from the arch as it rises; flowers spring up as it locks ─
cam_xy = (cam_to.x, cam_to.y)
breeze = (HOLD_RUBBLE + 20, HOLD_RUBBLE + 80, FRAMES - 42, FRAMES - 4, 0.09)
grass, grass_time = meadow.build("Meadow", ground, meadow.blade_collection(rng), (0, 0), cam_xy, start=HOLD_RUBBLE + 6,
                                         spread=(SETTLED - 10) / 48.0, grow=34, density_near=240, density_far=12, near_radius=9,
                                         seed=11, wind=breeze, clear_radius=1.3)
flowers, flower_time = meadow.build("Wildflowers", ground, meadow.flower_collection(rng), (0, 0), cam_xy, start=LOCK - 26,
                                             spread=1.2, grow=16, density_near=16, density_far=1.2, near_radius=10,
                                             seed=29, wind=(breeze[0], breeze[1], breeze[2], breeze[3], 0.07), size=(1.15, 1.7), pop=True, clear_radius=1.6, face_camera=True)

comp = c.composite(scene, mist=((0.95, 0.74, 0.52), 22, 380, 0.55), glow=dict(strength=0.25, threshold=4.0, size=0.6))


def sim_frame(out_frame):
    """1..HOLD: still rubble; then the simulation runs backwards; after LOCK the arch stays put."""
    if out_frame <= HOLD_RUBBLE:
        return SETTLED
    return max(1, SETTLED - (out_frame - HOLD_RUBBLE))


def before(out_frame):
    k = c.ease_in_out(c.window(out_frame, 1, LOCK + 20))
    cam.location = cam_from.lerp(cam_to, k)
    c.look_at(cam, aim_from.lerp(aim_to, k))
    for time_node, obj in ((grass_time, grass), (flower_time, flowers)):
        time_node.outputs[0].default_value = float(out_frame)
        obj.update_tag()
    comp["mist"].inputs[1].default_value = 0.55 - 0.4 * c.ease_in_out(c.window(out_frame, HOLD_RUBBLE, LOCK))  # the haze clears
    bpy.context.view_layer.update()


c.render(scene, opts, frame_map=sim_frame, before=before, label="b2_restored")
