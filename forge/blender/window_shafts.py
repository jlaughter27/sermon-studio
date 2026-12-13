"""
Window light shafts: a tall lancet window glows in the left wing of a dark back wall, and its
light reaches toward the viewer through thin haze in slowly breathing beams. Centre stays dark
for text. Loops exactly.
Suits: call to worship, Easter morning, "light of the world", a turn toward hope.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge_lib as F  # noqa: E402

a = F.args()
s = F.setup(a)
F.camera(s, location=(0, -16, 0.6), lens=32)

WALL_Y = 4.0
WIN_X, WIN_Z = -6.4, 1.2      # window centre (left wing)
WIN_W, WIN_H = 1.9, 4.2       # opening size

black = F.emission_material("Wall", (0, 0, 0), 0)


def block(cx, cz, w, h, depth=0.3, mat=black):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, WALL_Y, cz))
    b = bpy.context.active_object
    b.scale = (w, depth, h)
    b.data.materials.append(mat)
    return b


# Back wall built around the window opening.
left_edge, right_edge = WIN_X - WIN_W / 2, WIN_X + WIN_W / 2
bottom, top = WIN_Z - WIN_H / 2, WIN_Z + WIN_H / 2
block((left_edge - 15) / 2, 0, left_edge + 15, 30)            # left of window
block((right_edge + 25) / 2, 0, 25 - right_edge, 30)          # right of window
block(WIN_X, (bottom - 15) / 2, WIN_W, bottom + 15)           # below
block(WIN_X, (top + 15) / 2, WIN_W, 15 - top)                 # above
# Tracery: mullions and transoms inside the opening.
for i in (-1, 0, 1):
    block(WIN_X + i * WIN_W * 0.3, WIN_Z - 0.2, 0.07, WIN_H * 0.92, 0.34)
for k in (-1, 0, 1):
    block(WIN_X, WIN_Z + k * WIN_H * 0.27, WIN_W, 0.06, 0.34)

# The bright sky behind the glass.
sky = F.emission_material("Sky", (1.0, 0.8, 0.52), 0.85)
bpy.ops.mesh.primitive_plane_add(size=1, location=(WIN_X, WALL_Y + 1.2, WIN_Z))
glow = bpy.context.active_object
glow.scale = (WIN_W * 2.5, WIN_H * 2.5, 1)
glow.rotation_euler = (math.radians(90), 0, 0)
glow.data.materials.append(sky)
glow.visible_shadow = False   # the glow behind the glass must not block the sun

# Haze only in front of the wall, so the shafts start at the window.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, (WALL_Y - 0.2 - 9) / 2, 0))
haze = bpy.context.active_object
haze.scale = (26, WALL_Y - 0.2 + 9, 12)
m = bpy.data.materials.new("Haze")
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
scatter = nt.nodes.new("ShaderNodeVolumeScatter")
scatter.inputs["Density"].default_value = 0.06
scatter.inputs["Anisotropy"].default_value = 0.55
scatter.inputs["Color"].default_value = (1.0, 0.82, 0.56, 1)
nt.links.new(scatter.outputs[0], out.inputs["Volume"])
haze.data.materials.append(m)

# Sun behind the wall, shining through the window toward the viewer and down, away from the centre.
sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.energy = 9.0
sun_data.color = (1.0, 0.76, 0.46)
sun_data.angle = math.radians(0.3)
sun = bpy.data.objects.new("Sun", sun_data)
s.collection.objects.link(sun)


def aim(direction):
    sun.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()


def update(frame):
    p = F.phase(frame, a["frames"])
    # A slow sweep and a gentle breath; whole cycles keep the loop exact.
    aim((0.62 + 0.07 * math.sin(p), -1.0, -0.55 + 0.05 * math.cos(p)))
    sun_data.energy = 9.0 + 1.0 * math.sin(2 * p)


F.render(s, a, update)
