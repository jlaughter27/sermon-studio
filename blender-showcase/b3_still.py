"""B3 — Peace, Be Still: a storm sea under heavy cloud falls calm; the clouds part, a dawn
sun breaks through, and the water ends as still glass holding the light.
Shows: Blender's ocean simulation (FFT waves + foam), an animated procedural sky, time easing."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import common as c  # noqa: E402

FRAMES = 180
opts = c.args()
scene = c.reset(seed=31)
c.setup_render(scene, FRAMES, opts, samples=48, look="Punchy", exposure=0.0)
scene.eevee.use_raytracing = False  # only the sky is reflected; screen-space tracing banded at the horizon

SUN_DIR = Vector((-0.2, 1.0, 0.058)).normalized()  # where the sun sits: ahead, a little left, just above the sea


def calm(f):
    """0 = storm, 1 = perfect calm (eased, finished well before the end)."""
    return c.ease_in_out(c.window(f, 10, 140))


# ── sky (world shader): gradient + sun + a cloud deck that thins and lights up ─
w = c.world(scene, (0, 0, 0), 1.0)
nt = w.node_tree
N = nt.nodes
L = nt.links
tc = N.new("ShaderNodeTexCoord")
norm = N.new("ShaderNodeVectorMath")
norm.operation = "NORMALIZE"
L.new(tc.outputs["Generated"], norm.inputs[0])
sep = N.new("ShaderNodeSeparateXYZ")
L.new(norm.outputs["Vector"], sep.inputs[0])
grad = N.new("ShaderNodeValToRGB")
g = grad.color_ramp
g.elements[0].position, g.elements[0].color = 0.0, (1.0, 0.6, 0.3, 1)
g.elements[1].position, g.elements[1].color = 0.34, (0.02, 0.035, 0.09, 1)
for pos, col in ((0.035, (0.92, 0.46, 0.34, 1)), (0.11, (0.2, 0.18, 0.34, 1)), (0.2, (0.06, 0.09, 0.22, 1))):
    e = g.elements.new(pos)
    e.color = col
L.new(sep.outputs["Z"], grad.inputs["Fac"])
# sun glow and disc
dot = N.new("ShaderNodeVectorMath")
dot.operation = "DOT_PRODUCT"
L.new(norm.outputs["Vector"], dot.inputs[0])
dot.inputs[1].default_value = SUN_DIR
glow_pow = N.new("ShaderNodeMath")
glow_pow.operation = "POWER"
L.new(dot.outputs["Value"], glow_pow.inputs[0])
glow_pow.inputs[1].default_value = 70.0
disc = N.new("ShaderNodeMapRange")
disc.inputs["From Min"].default_value = 0.99955
disc.inputs["From Max"].default_value = 0.99975
L.new(dot.outputs["Value"], disc.inputs["Value"])
sun_vis = N.new("ShaderNodeValue")
sun_vis.outputs[0].default_value = 0.0
glow_v = N.new("ShaderNodeMath")
glow_v.operation = "MULTIPLY"
L.new(glow_pow.outputs[0], glow_v.inputs[0])
L.new(sun_vis.outputs[0], glow_v.inputs[1])
disc_v = N.new("ShaderNodeMath")
disc_v.operation = "MULTIPLY"
L.new(disc.outputs["Result"], disc_v.inputs[0])
L.new(sun_vis.outputs[0], disc_v.inputs[1])
glow_col = N.new("ShaderNodeMix")
glow_col.data_type = "RGBA"
glow_col.blend_type = "ADD"
L.new(glow_v.outputs[0], glow_col.inputs["Factor"])
L.new(grad.outputs["Color"], glow_col.inputs["A"])
glow_col.inputs["B"].default_value = (1.0, 0.62, 0.3, 1)
disc_col = N.new("ShaderNodeMix")
disc_col.data_type = "RGBA"
disc_col.blend_type = "ADD"
L.new(disc_v.outputs[0], disc_col.inputs["Factor"])
L.new(glow_col.outputs["Result"], disc_col.inputs["A"])
disc_col.inputs["B"].default_value = (6.0, 3.9, 2.2, 1)
# clouds: 4D noise on the view direction, flattened toward the horizon
proj = N.new("ShaderNodeVectorMath")
proj.operation = "DIVIDE"
L.new(norm.outputs["Vector"], proj.inputs[0])
zmax = N.new("ShaderNodeMath")
zmax.operation = "MAXIMUM"
L.new(sep.outputs["Z"], zmax.inputs[0])
zmax.inputs[1].default_value = 0.06
comb = N.new("ShaderNodeCombineXYZ")
L.new(zmax.outputs[0], comb.inputs["X"])
L.new(zmax.outputs[0], comb.inputs["Y"])
comb.inputs["Z"].default_value = 1.0
L.new(comb.outputs["Vector"], proj.inputs[1])
cloud = N.new("ShaderNodeTexNoise")
cloud.noise_dimensions = "4D"
cloud.inputs["Scale"].default_value = 0.55
cloud.inputs["Detail"].default_value = 9
cloud.inputs["Roughness"].default_value = 0.62
L.new(proj.outputs["Vector"], cloud.inputs["Vector"])
mask = N.new("ShaderNodeMapRange")
mask.inputs["To Min"].default_value = 0.0
mask.inputs["To Max"].default_value = 1.0
L.new(cloud.outputs["Fac"], mask.inputs["Value"])
above = N.new("ShaderNodeMapRange")  # no clouds below the horizon line
above.inputs["From Min"].default_value = 0.012
above.inputs["From Max"].default_value = 0.1
L.new(sep.outputs["Z"], above.inputs["Value"])
cmask = N.new("ShaderNodeMath")
cmask.operation = "MULTIPLY"
L.new(mask.outputs["Result"], cmask.inputs[0])
L.new(above.outputs["Result"], cmask.inputs[1])
cloud_col = N.new("ShaderNodeMix")  # storm slate -> sunlit peach, brighter toward the sun
cloud_col.data_type = "RGBA"
storm_ramp = N.new("ShaderNodeValToRGB")  # storm cloud: pale grey at the horizon, slate overhead
storm_ramp.color_ramp.elements[0].position, storm_ramp.color_ramp.elements[0].color = 0.0, (0.27, 0.32, 0.39, 1)
storm_ramp.color_ramp.elements[1].position, storm_ramp.color_ramp.elements[1].color = 0.16, (0.03, 0.038, 0.052, 1)
L.new(sep.outputs["Z"], storm_ramp.inputs["Fac"])
L.new(storm_ramp.outputs["Color"], cloud_col.inputs["A"])
cloud_col.inputs["B"].default_value = (0.95, 0.56, 0.4, 1)
lit = N.new("ShaderNodeMath")
lit.operation = "MULTIPLY"
glow_soft = N.new("ShaderNodeMath")
glow_soft.operation = "POWER"
L.new(dot.outputs["Value"], glow_soft.inputs[0])
glow_soft.inputs[1].default_value = 4.0
L.new(glow_soft.outputs[0], lit.inputs[0])
L.new(lit.outputs[0], cloud_col.inputs["Factor"])
sky_mix = N.new("ShaderNodeMix")
sky_mix.data_type = "RGBA"
L.new(cmask.outputs[0], sky_mix.inputs["Factor"])
L.new(disc_col.outputs["Result"], sky_mix.inputs["A"])
L.new(cloud_col.outputs["Result"], sky_mix.inputs["B"])
bg = N["Background"]
L.new(sky_mix.outputs["Result"], bg.inputs["Color"])

# ── the sea ─────────────────────────────────────────────────────────────────
bpy.ops.mesh.primitive_plane_add(size=1)
sea = bpy.context.object
ocean = sea.modifiers.new("Ocean", "OCEAN")
ocean.geometry_mode = "GENERATE"
ocean.spatial_size = 60
ocean.repeat_x = ocean.repeat_y = 16
ocean.resolution = 9 if opts["preview"] else 14
ocean.viewport_resolution = 6
ocean.wind_velocity = 24
ocean.choppiness = 1.3
ocean.use_normals = True
sea.location = (-ocean.spatial_size * ocean.repeat_x / 2, -60, 0)  # the generated grid grows from its corner
far = bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 2900, -0.08))
far_sea = bpy.context.object

water = bpy.data.materials.new("Water")
water.use_nodes = True
wt = water.node_tree
wb = wt.nodes["Principled BSDF"]
wb.inputs["Base Color"].default_value = (0.008, 0.03, 0.04, 1)
wb.inputs["Roughness"].default_value = 0.03
wb.inputs["IOR"].default_value = 1.333
geo = wt.nodes.new("ShaderNodeNewGeometry")  # whitecaps: foam on the high crests, only while it storms
gsep = wt.nodes.new("ShaderNodeSeparateXYZ")
wt.links.new(geo.outputs["Position"], gsep.inputs[0])
crest = wt.nodes.new("ShaderNodeMapRange")
crest.inputs["From Min"].default_value = 0.45
crest.inputs["From Max"].default_value = 1.5
wt.links.new(gsep.outputs["Z"], crest.inputs["Value"])
streaks = wt.nodes.new("ShaderNodeTexNoise")
streaks.inputs["Scale"].default_value = 1.2
streaks.inputs["Detail"].default_value = 8
wt.links.new(geo.outputs["Position"], streaks.inputs["Vector"])
breakup = wt.nodes.new("ShaderNodeMapRange")
breakup.inputs["From Min"].default_value = 0.42
breakup.inputs["From Max"].default_value = 0.62
wt.links.new(streaks.outputs["Fac"], breakup.inputs["Value"])
crest_b = wt.nodes.new("ShaderNodeMath")
crest_b.operation = "MULTIPLY"
wt.links.new(crest.outputs["Result"], crest_b.inputs[0])
wt.links.new(breakup.outputs["Result"], crest_b.inputs[1])
storm_v = wt.nodes.new("ShaderNodeValue")
storm_v.outputs[0].default_value = 1.0
foam_amt = wt.nodes.new("ShaderNodeMath")
foam_amt.operation = "MULTIPLY"
wt.links.new(crest_b.outputs[0], foam_amt.inputs[0])
wt.links.new(storm_v.outputs[0], foam_amt.inputs[1])
foam_mix = wt.nodes.new("ShaderNodeMix")
foam_mix.data_type = "RGBA"
wt.links.new(foam_amt.outputs[0], foam_mix.inputs["Factor"])
foam_mix.inputs["A"].default_value = (0.008, 0.03, 0.04, 1)
foam_mix.inputs["B"].default_value = (0.7, 0.74, 0.76, 1)
wt.links.new(foam_mix.outputs["Result"], wb.inputs["Base Color"])
rough_mix = wt.nodes.new("ShaderNodeMapRange")
rough_mix.inputs["To Min"].default_value = 0.05
rough_mix.inputs["To Max"].default_value = 0.8
wt.links.new(foam_amt.outputs[0], rough_mix.inputs["Value"])
wt.links.new(rough_mix.outputs["Result"], wb.inputs["Roughness"])
c.assign(sea, water)
c.assign(far_sea, water)

sun = c.light("SUN", (0, 0, 20), 0.0, color=(1.0, 0.7, 0.42), size=math.radians(1.0), name="Sun")
storm_light = c.light("SUN", (0, 0, 20), 0.0, color=(0.62, 0.72, 0.88), size=math.radians(25), name="StormLight")
storm_light.rotation_euler = Vector((0.25, 0.55, -1.0)).normalized().to_track_quat("-Z", "Y").to_euler()
sun.rotation_euler = (-SUN_DIR).to_track_quat("-Z", "Y").to_euler()
sun.data.specular_factor = 0.0  # the round sun in the sky is what the water reflects; the lamp only lights
# (no mist volume: it banded at the horizon; depth comes from the sky and the reflections)

# ── timeline ───────────────────────────────────────────────────────────────
T_TOTAL = 7.0  # seconds of ocean time that pass, slowing to a stop as the sea calms
c.key_path(ocean, "time", c.sample(lambda f: T_TOTAL * c.ease_out(c.window(f, 1, 165), 2.4), FRAMES, 2))
c.key_path(ocean, "wave_scale", c.sample(lambda f: 2.4 * (1 - calm(f)) ** 1.6 + 0.06, FRAMES, 2))
c.key_path(ocean, "choppiness", c.sample(lambda f: 0.25 + 1.15 * (1 - calm(f)), FRAMES, 3))
c.key_path(mask.inputs["From Min"], "default_value", c.sample(lambda f: 0.08 + 0.6 * calm(f), FRAMES, 2))
c.key_path(mask.inputs["From Max"], "default_value", c.sample(lambda f: 0.22 + 0.62 * calm(f), FRAMES, 2))
c.key_path(cloud.inputs["W"], "default_value", c.sample(lambda f: 1.3 * c.ease_out(c.window(f, 1, 165), 2.4), FRAMES, 2))
c.key_path(lit.inputs[1], "default_value", c.sample(lambda f: 0.15 + 0.85 * calm(f), FRAMES, 3))
c.key_path(bg.inputs["Strength"], "default_value", c.sample(lambda f: 0.55 + 0.45 * calm(f), FRAMES, 2))
c.key_path(storm_v.outputs[0], "default_value", c.sample(lambda f: (1 - calm(f)) ** 1.5, FRAMES, 3))
c.key_path(storm_light.data, "energy", c.sample(lambda f: 2.2 * (1 - calm(f)) ** 1.2, FRAMES, 3))
c.key_path(sun_vis.outputs[0], "default_value", c.sample(lambda f: c.ease_in_out(c.window(f, 55, 150)), FRAMES, 2))
c.key_path(sun.data, "energy", c.sample(lambda f: 2.6 * c.ease_in_out(c.window(f, 55, 150)), FRAMES, 3))

base, aim = Vector((0.0, -20.0, 2.2)), Vector((-0.6, 200.0, 9.5))
cam = c.camera(base, aim, lens=24)
for f in list(range(1, FRAMES + 1, 2)) + [FRAMES]:
    storm = (1 - calm(f)) ** 1.4
    t = f / 30
    cam.location = base + Vector((0, 0, 0.55 * storm * math.sin(t * 2.1)))
    c.look_at(cam, aim + Vector((0, 0, 3.0 * storm * math.sin(t * 1.7 + 0.6))))
    cam.rotation_euler[1] = 0.05 * storm * math.sin(t * 1.3)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

c.bloom(scene, strength=0.14, threshold=1.5, size=0.3)
c.render(scene, opts, label="b3_still")
