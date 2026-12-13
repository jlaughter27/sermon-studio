"""
Water caustics: rippling light lines on a deep teal floor, brightest in the wings and calm in the
centre. Loops exactly (the noise travels round a circle in 4D, so it never reverses).
Suits: baptism, "living water", the well, the sea, rest by still waters.
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge_lib as F  # noqa: E402

a = F.args()
s = F.setup(a)
cam = F.camera(s, location=(0, 0, 10), rotation=(0, 0, 0), lens=35)

bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
floor = bpy.context.active_object
aspect = a["width"] / a["height"]
floor.scale = (13 * aspect / 2.71, 13 / 2.71, 1)

m = bpy.data.materials.new("Caustics")
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
N = nt.nodes.new
out = N("ShaderNodeOutputMaterial")
coord = N("ShaderNodeTexCoord")
mapping = N("ShaderNodeMapping")
vor = N("ShaderNodeTexVoronoi")
vor.voronoi_dimensions = "4D"
vor.feature = "DISTANCE_TO_EDGE"
vor.inputs["Scale"].default_value = 16.0
vor2 = N("ShaderNodeTexVoronoi")
vor2.voronoi_dimensions = "4D"
vor2.feature = "DISTANCE_TO_EDGE"
vor2.inputs["Scale"].default_value = 27.0
lines = N("ShaderNodeMapRange")          # thin bright edges
lines.inputs["From Min"].default_value = 0.0
lines.inputs["From Max"].default_value = 0.035
lines.inputs["To Min"].default_value = 1.0
lines.inputs["To Max"].default_value = 0.0
lines2 = N("ShaderNodeMapRange")
lines2.inputs["From Min"].default_value = 0.0
lines2.inputs["From Max"].default_value = 0.03
lines2.inputs["To Min"].default_value = 0.45
lines2.inputs["To Max"].default_value = 0.0
add = N("ShaderNodeMath")
add.operation = "ADD"
sep = N("ShaderNodeSeparateXYZ")          # wing mask: calm centre, bright edges
absx = N("ShaderNodeMath")
absx.operation = "ABSOLUTE"
wing = N("ShaderNodeMapRange")
wing.inputs["From Min"].default_value = 0.16
wing.inputs["From Max"].default_value = 0.42
wing.inputs["To Min"].default_value = 0.02
wing.inputs["To Max"].default_value = 1.0
masked = N("ShaderNodeMath")
masked.operation = "MULTIPLY"
ramp_light = N("ShaderNodeMix")
ramp_light.data_type = "RGBA"
ramp_light.inputs["A"].default_value = (0.0008, 0.006, 0.009, 1)    # deep teal floor, dark enough behind text
ramp_light.inputs["B"].default_value = (0.35, 0.8, 0.78, 1)      # light lines
em = N("ShaderNodeEmission")
em.inputs["Strength"].default_value = 1.0
L = nt.links.new
L(coord.outputs["Object"], mapping.inputs["Vector"])
L(mapping.outputs["Vector"], vor.inputs["Vector"])
L(mapping.outputs["Vector"], vor2.inputs["Vector"])
L(vor.outputs["Distance"], lines.inputs["Value"])
L(vor2.outputs["Distance"], lines2.inputs["Value"])
L(lines.outputs["Result"], add.inputs[0])
L(lines2.outputs["Result"], add.inputs[1])
L(coord.outputs["Object"], sep.inputs["Vector"])
L(sep.outputs["X"], absx.inputs[0])
L(absx.outputs[0], wing.inputs["Value"])
L(add.outputs[0], masked.inputs[0])
L(wing.outputs["Result"], masked.inputs[1])
L(masked.outputs[0], ramp_light.inputs["Factor"])
L(ramp_light.outputs["Result"], em.inputs["Color"])
L(em.outputs[0], out.inputs["Surface"])
floor.data.materials.append(m)

R = 0.12  # radius of the circle the noise travels in 4D (small: slow, gentle drift)


def update(frame):
    p = F.phase(frame, a["frames"])
    # cos into a spatial offset and sin into W: the pattern flows round a loop, never back and forth.
    mapping.inputs["Location"].default_value = (R * math.cos(p), R * 0.6 * math.cos(p), 0)
    vor.inputs["W"].default_value = R * math.sin(p)
    vor2.inputs["W"].default_value = 3.0 + R * 1.3 * math.sin(p + 1.1)


F.render(s, a, update)
