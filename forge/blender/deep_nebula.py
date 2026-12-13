"""
Sermon Studio Ultimate — Offline Plate 4: Deep Creation Nebula (Cycles Metal)
Renders a seamless 30s (900f @ 30fps) 1900x700 volumetric amber & midnight-indigo
creation nebula via Cycles Metal for Genesis, Psalms, and Revelation series.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/deep_nebula.py -- \
    --out public/plates/deep-nebula-30s.mp4 --frames 900
"""
import math
import os
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_path = argv[argv.index("--out") + 1] if "--out" in argv else "public/plates/deep-nebula-30s.mp4"
frames = int(argv[argv.index("--frames") + 1]) if "--frames" in argv else 900
os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for dev in prefs.devices:
    dev.use = dev.type == "METAL"
scene.cycles.device = "GPU"
scene.cycles.samples = 48
scene.cycles.use_denoising = True
if hasattr(scene.cycles, "denoising_use_gpu"):
    scene.cycles.denoising_use_gpu = True

scene.render.resolution_x = 1900
scene.render.resolution_y = 700
scene.render.fps = 30
scene.frame_start = 1
scene.frame_end = frames
if hasattr(scene.render.image_settings, "media_type"):
    scene.render.image_settings.media_type = "VIDEO"  # required before FFMPEG in Blender 5
scene.render.image_settings.file_format = "FFMPEG"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "HIGH"
scene.render.filepath = os.path.abspath(out_path)

world = bpy.data.worlds.new("NebulaWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.004, 0.007, 0.016, 1.0)

# Volumetric nebula cloud cube
bpy.ops.mesh.primitive_cube_add(size=10.0, location=(0, 2.0, 0))
cloud = bpy.context.active_object
cloud.scale = (2.2, 1.0, 1.0)
mat = bpy.data.materials.new("NebulaVolMat")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
nodes.clear()

out_n = nodes.new("ShaderNodeOutputMaterial")
vol = nodes.new("ShaderNodeVolumePrincipled")
vol.inputs["Color"].default_value = (0.28, 0.44, 0.78, 1.0)
vol.inputs["Emission Color"].default_value = (0.95, 0.68, 0.30, 1.0)
vol.inputs["Emission Strength"].default_value = 0.08
noise = nodes.new("ShaderNodeTexNoise")
noise.noise_dimensions = "4D"
noise.inputs["Scale"].default_value = 1.8
noise.inputs["Detail"].default_value = 8.0
ramp = nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.46
ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
ramp.color_ramp.elements[1].position = 0.78
ramp.color_ramp.elements[1].color = (0.16, 0.16, 0.16, 1)
links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
links.new(ramp.outputs["Color"], vol.inputs["Density"])
links.new(vol.outputs["Volume"], out_n.inputs["Volume"])
cloud.data.materials.append(mat)

cam_data = bpy.data.cameras.new("NebulaCam")
cam_data.lens = 32
cam = bpy.data.objects.new("NebulaCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -8.0, 0)
cam.rotation_euler = (math.radians(90), 0, 0)

# Dual cosmic wing lights orbiting seamlessly
l1_data = bpy.data.lights.new("AmberStar", type="POINT")
l1_data.energy = 8000
l1_data.color = (1.0, 0.74, 0.38)
l1 = bpy.data.objects.new("AmberStar", l1_data)
scene.collection.objects.link(l1)

l2_data = bpy.data.lights.new("AzureStar", type="POINT")
l2_data.energy = 6000
l2_data.color = (0.28, 0.54, 1.0)
l2 = bpy.data.objects.new("AzureStar", l2_data)
scene.collection.objects.link(l2)

# Exact per-frame periodic evaluation (evolves 4D volume W along a closed circle + dual star orbits; zero seam duplicate!)
for f in range(1, frames + 1):
    ang = ((f - 1) / float(frames)) * math.tau
    noise.inputs["W"].default_value = math.sin(ang) * 0.45
    noise.inputs["W"].keyframe_insert(data_path="default_value", frame=f)
    l1.location = (-4.5 + math.cos(ang) * 1.1, 1.5 + math.sin(ang) * 0.8, math.sin(ang) * 0.7)
    l2.location = (4.5 - math.cos(ang) * 1.1, 1.8 - math.sin(ang) * 0.8, -math.sin(ang) * 0.7)
    l1.keyframe_insert(data_path="location", frame=f)
    l2.keyframe_insert(data_path="location", frame=f)

bpy.ops.render.render(animation=True)
print(f"✓ Forged 30s Deep Creation Nebula plate -> {out_path}")
