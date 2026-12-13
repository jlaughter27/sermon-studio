"""
Embers and dust: warm specks rising slowly through the side wings, each fading in and out on its
own cycle. On pure black, for mixBlendMode "screen" over a scene (or --alpha). Loops exactly.
Suits: prayer, Pentecost (with a cooler or brighter colour), candlelight services, quiet holds.
"""
import math
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge_lib as F  # noqa: E402

a = F.args()
s = F.setup(a)
F.camera(s, location=(0, -16, 0), lens=32)
s.render.use_motion_blur = True
s.render.motion_blur_shutter = 0.5

# One material; brightness and colour come from each object's colour (Object Info node).
mat = bpy.data.materials.new("Ember")
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
info = nt.nodes.new("ShaderNodeObjectInfo")
em = nt.nodes.new("ShaderNodeEmission")
mul = nt.nodes.new("ShaderNodeMath")
mul.operation = "MULTIPLY"
mul.inputs[1].default_value = 3.2   # kept low so the colour survives instead of clipping to white
nt.links.new(info.outputs["Color"], em.inputs["Color"])
nt.links.new(info.outputs["Alpha"], mul.inputs[0])
nt.links.new(mul.outputs[0], em.inputs["Strength"])
nt.links.new(em.outputs[0], out.inputs["Surface"])

rng = random.Random(23)
specks = []
COUNT = 150
for i in range(COUNT):
    side = -1 if i % 2 == 0 else 1
    x = side * rng.uniform(5.2, 10.5)            # wings only; the centre third stays clear
    y = rng.uniform(-2.0, 3.0)
    size = rng.uniform(0.018, 0.05) * (1.6 if rng.random() < 0.12 else 1)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=size, location=(x, y, 0))
    ob = bpy.context.active_object
    ob.data.materials.append(mat)
    warm = rng.uniform(0, 1)
    specks.append({
        "ob": ob, "x": x, "y": y,
        "cycles": rng.choice([1, 1, 2, 2, 3]),     # whole cycles per loop: exact repeat
        "phase": rng.uniform(0, 1),
        "rise": rng.uniform(6.5, 9.5),
        "sway": rng.uniform(0.15, 0.5), "sway_cycles": rng.choice([2, 3, 4]), "sway_phase": rng.uniform(0, math.tau),
        "color": (1.0, 0.42 + 0.25 * warm, 0.12 + 0.12 * warm),
        "peak": rng.uniform(0.35, 1.0),
    })


def update(frame):
    t = (frame - 1) / float(a["frames"])
    for sp in specks:
        u = (t * sp["cycles"] + sp["phase"]) % 1.0          # position through this speck's rise
        z = -4.2 + u * sp["rise"]
        sway = sp["sway"] * math.sin(t * math.tau * sp["sway_cycles"] + sp["sway_phase"])
        sp["ob"].location = (sp["x"] + sway, sp["y"], z)
        fade = math.sin(math.pi * u) ** 1.5                 # dark at both ends of the rise: no pop
        r, g, b = sp["color"]
        sp["ob"].color = (r, g, b, sp["peak"] * fade)


F.render(s, a, update)
