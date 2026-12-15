"""B5 — Fan into Flame: thousands of embers drift and swirl across the dark, then spiral in and
settle into a still flame of light, white-hot at its heart, mirrored in a dark glossy floor.
Shows: Geometry Nodes driving 3,600 points with per-point timing, emission and glow."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import common as c  # noqa: E402

FRAMES = 170
ARRIVE = 68  # frames each ember takes to arrive once it starts
opts = c.args()
scene = c.reset(seed=53)
c.setup_render(scene, FRAMES, opts, samples=64, look="Punchy", exposure=0.0)
c.world(scene, (0.004, 0.003, 0.003), 1.0)
rng = random.Random(53)

Z0 = 2.4  # swirl centre height; the floor sits under the flame's foot
BOTTOM = 0.15
# three tongues of flame: (base x, height, half-width, lean) — a tall centre, two shorter sides
TONGUES = ((0.0, 4.45, 0.9, 0.1), (-0.4, 2.3, 0.66, -0.38), (0.44, 2.75, 0.66, 0.32))


def tongue_width(h):
    """Half-width profile along a tongue (0 = base, 1 = tip): round foot, long pointed tip."""
    return math.sqrt(h / 0.22) if h < 0.22 else ((1 - h) / 0.78) ** 1.35


def in_flame(x, z):
    """Returns how deep inside the flame a point is (0 outside, 1 on a tongue's centre line)."""
    best = 0.0
    rise = (z - BOTTOM) / 1.1
    if abs(x) > 0.28 + 1.25 * math.sqrt(max(0.0, min(1.0, rise))):  # a narrow, rounded foot
        return 0.0
    for x0, height, half, lean in TONGUES:
        h = (z - BOTTOM) / height
        if 0 <= h <= 1:
            cx = x0 + lean * h * h + 0.08 * math.sin(h * 7.0 + x0 * 3)
            w = half * tongue_width(h)
            if w > 0 and abs(x - cx) <= w:
                best = max(best, 1 - abs(x - cx) / w)
    return best


targets = []
while len(targets) < 3200:
    x, z = rng.uniform(-1.6, 1.6), rng.uniform(BOTTOM, BOTTOM + 4.45)
    depth = in_flame(x, z)
    if depth > 0:
        core = depth ** 1.4 * (1 - 0.75 * (z - BOTTOM) / 4.45)  # white-hot low in the middle, orange at the edges and tips
        targets.append((Vector((x, rng.uniform(-0.18, 0.18) * (0.3 + depth), z)), max(0.0, min(1.0, core))))
while len(targets) < 3600:  # sparks that came to rest just above and around the tongues
    x, z = rng.uniform(-1.8, 1.8), rng.uniform(BOTTOM + 1.0, BOTTOM + 5.3)
    if in_flame(x, z) == 0 and any(in_flame(x + dx, z - dz) > 0 for dx in (-0.35, 0, 0.35) for dz in (0.3, 0.7)):
        targets.append((Vector((x, rng.uniform(-0.4, 0.4), z)), -1.0))

verts, starts, delays, spins, sizes, heats = [], [], [], [], [], []
for p, core in targets:
    verts.append(p)
    ang, rad = rng.uniform(0, math.tau), 0.4 + 10.6 * rng.random() ** 0.8  # no empty hole in the middle
    start = Vector((math.cos(ang) * rad * 1.15, rng.uniform(-4, 5), Z0 + math.sin(ang) * rad * 0.55))
    starts.append(start)
    delays.append(6 + 70 * (rad - 0.4) / 10.6 * rng.uniform(0.75, 1.0) + rng.uniform(0, 10))
    spins.append(rng.uniform(1.2, 3.4) * rng.choice((1, 1, -1)))
    sizes.append(rng.uniform(0.012, 0.022) if core >= 0 else rng.uniform(0.006, 0.011))
    heats.append(max(0.0, core) * rng.uniform(0.8, 1.0) if core >= 0 else rng.uniform(0.0, 0.25))

me = bpy.data.meshes.new("Embers")
me.from_pydata([tuple(v) for v in verts], [], [])
for name, kind, values in (("start", "FLOAT_VECTOR", starts), ("delay", "FLOAT", delays), ("spin", "FLOAT", spins), ("size", "FLOAT", sizes), ("heat", "FLOAT", heats)):
    a = me.attributes.new(name=name, type=kind, domain="POINT")
    if kind == "FLOAT_VECTOR":
        a.data.foreach_set("vector", [x for v in values for x in v])
    else:
        a.data.foreach_set("value", values)
embers = c.link(bpy.data.objects.new("Embers", me))

# ember material: colour from each ember's heat; one glow value for the whole swarm
ember_mat = bpy.data.materials.new("Ember")
ember_mat.use_nodes = True
et = ember_mat.node_tree
et.nodes.clear()
heat = et.nodes.new("ShaderNodeAttribute")
heat.attribute_type = "INSTANCER"
heat.attribute_name = "heat"
hr = et.nodes.new("ShaderNodeValToRGB")
hr.color_ramp.elements[0].color = (0.85, 0.12, 0.02, 1)
hr.color_ramp.elements[1].color = (1.0, 0.95, 0.82, 1)
hr.color_ramp.elements.new(0.35).color = (1.0, 0.42, 0.06, 1)
hr.color_ramp.elements.new(0.7).color = (1.0, 0.78, 0.38, 1)
et.links.new(heat.outputs["Fac"], hr.inputs["Fac"])
glow = et.nodes.new("ShaderNodeValue")
glow.outputs[0].default_value = 6.0
em = et.nodes.new("ShaderNodeEmission")
et.links.new(hr.outputs["Color"], em.inputs["Color"])
et.links.new(glow.outputs[0], em.inputs["Strength"])
out = et.nodes.new("ShaderNodeOutputMaterial")
et.links.new(em.outputs[0], out.inputs["Surface"])

# ── geometry nodes: each ember spirals from its start to its place in the cross ─
ng = bpy.data.node_groups.new("Gather", "GeometryNodeTree")
ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
N, Lk = ng.nodes, ng.links
gin, gout = N.new("NodeGroupInput"), N.new("NodeGroupOutput")


def named(name, kind):
    n = N.new("GeometryNodeInputNamedAttribute")
    n.data_type = kind
    n.inputs["Name"].default_value = name
    return n.outputs["Attribute"]


def math_node(op, a, b=None):
    n = N.new("ShaderNodeMath")
    n.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            Lk.new(v, n.inputs[i])
    return n.outputs[0]


def vmath(op, a, b=None, scale=None):
    n = N.new("ShaderNodeVectorMath")
    n.operation = op
    Lk.new(a, n.inputs[0])
    if b is not None:
        Lk.new(b, n.inputs[1])
    if scale is not None:
        Lk.new(scale, n.inputs["Scale"])
    return n.outputs["Vector"]


pts = N.new("GeometryNodeMeshToPoints")
Lk.new(gin.outputs[0], pts.inputs["Mesh"])
frame = N.new("GeometryNodeInputSceneTime").outputs["Frame"]
delay = named("delay", "FLOAT")
mr = N.new("ShaderNodeMapRange")
mr.interpolation_type = "SMOOTHERSTEP"
mr.clamp = True
Lk.new(frame, mr.inputs["Value"])
Lk.new(delay, mr.inputs["From Min"])
Lk.new(math_node("ADD", delay, float(ARRIVE)), mr.inputs["From Max"])
t = mr.outputs["Result"]
remain = math_node("SUBTRACT", 1.0, t)
angle = math_node("MULTIPLY", named("spin", "FLOAT"), math_node("POWER", remain, 1.6))
rot = N.new("ShaderNodeVectorRotate")
rot.rotation_type = "AXIS_ANGLE"
Lk.new(named("start", "FLOAT_VECTOR"), rot.inputs["Vector"])
rot.inputs["Center"].default_value = (0, 0, Z0)
rot.inputs["Axis"].default_value = (0, 1, 0)
Lk.new(angle, rot.inputs["Angle"])
target = N.new("GeometryNodeInputPosition").outputs["Position"]
toward = vmath("SUBTRACT", target, rot.outputs["Vector"])
pos = vmath("ADD", rot.outputs["Vector"], vmath("SCALE", toward, scale=t))
setp = N.new("GeometryNodeSetPosition")
Lk.new(pts.outputs["Points"], setp.inputs["Geometry"])
Lk.new(pos, setp.inputs["Position"])
ico = N.new("GeometryNodeMeshIcoSphere")
ico.inputs["Radius"].default_value = 1.0
ico.inputs["Subdivisions"].default_value = 2
inst = N.new("GeometryNodeInstanceOnPoints")
Lk.new(setp.outputs["Geometry"], inst.inputs["Points"])
Lk.new(ico.outputs["Mesh"], inst.inputs["Instance"])
Lk.new(named("size", "FLOAT"), inst.inputs["Scale"])
setm = N.new("GeometryNodeSetMaterial")
setm.inputs["Material"].default_value = ember_mat
Lk.new(inst.outputs["Instances"], setm.inputs["Geometry"])
Lk.new(setm.outputs["Geometry"], gout.inputs[0])
mod = embers.modifiers.new("Gather", "NODES")
mod.node_group = ng

# ── the room: a dark glossy floor, a warm light that swells as the cross completes ─
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 10, BOTTOM - 0.02))
floor = bpy.context.object
c.assign(floor, c.principled("Floor", (0.01, 0.008, 0.007), rough=0.3, spec=0.45))
core = c.light("POINT", (0, 0.35, BOTTOM + 1.6), 0.0, color=(1.0, 0.55, 0.22), size=0.9, name="FlameGlow")
c.key_path(core.data, "energy", c.sample(lambda f: 70 * c.ease_in_out(c.window(f, 70, 150)), FRAMES, 3))
c.key_path(glow.outputs[0], "default_value", c.sample(lambda f: 5.0 + 1.8 * c.ease_in_out(c.window(f, 110, 160)), FRAMES, 3))

cam_a, cam_b = Vector((0.0, -18.4, 1.55)), Vector((0.0, -16.0, 1.7))
aim_a, aim_b = Vector((0.0, 0.0, 2.3)), Vector((0.0, 0.0, 2.25))
cam = c.camera(cam_a, aim_a, lens=35)
for f in list(range(1, FRAMES + 1, 3)) + [FRAMES]:
    k = c.ease_out(c.window(f, 1, 160), 3)
    cam.location = cam_a.lerp(cam_b, k)
    c.look_at(cam, aim_a.lerp(aim_b, k))
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

c.bloom(scene, strength=0.6, threshold=0.8, size=0.6)
c.render(scene, opts, label="b5_gathered")
