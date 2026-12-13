"""
Sermon Studio V3 — Offline Series Forge (Stage 1: Headless Blender Metal GPU)

Run ONCE per 6-week series (never on Sunday morning!) to pre-bake a photorealistic
30-second (900f @ 30fps) 1900x700 seamless volumetric light plate on Apple M2 Max Metal:

  brew install --cask blender
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/cathedral_rays.py -- \
    --out public/plates/cathedral-gold-30s.mp4 --frames 900

Then composite instantaneously across every weekly slide via `<ThemeStage plateVideo="plates/cathedral-gold-30s.mp4" />`.
"""
import math
import os
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_path = argv[argv.index("--out") + 1] if "--out" in argv else "public/plates/cathedral-gold-30s.mp4"
frames = int(argv[argv.index("--frames") + 1]) if "--frames" in argv else 900
os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

# Reset scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Enable Apple Silicon Metal GPU in Cycles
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

# 1900x700 native LED wall dimensions
scene.render.resolution_x = 1900
scene.render.resolution_y = 700
scene.render.resolution_percentage = 100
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

# Volumetric dark sanctuary world
world = bpy.data.worlds.new("SanctuaryWorld")
scene.world = world
world.use_nodes = True
nodes = world.node_tree.nodes
links = world.node_tree.links
nodes.clear()
out_node = nodes.new("ShaderNodeOutputWorld")
bg = nodes.new("ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.012, 0.010, 0.009, 1.0)
bg.inputs["Strength"].default_value = 1.0
vol = nodes.new("ShaderNodeVolumeScatter")
vol.inputs["Color"].default_value = (0.95, 0.78, 0.52, 1.0)
vol.inputs["Density"].default_value = 0.045
vol.inputs["Anisotropy"].default_value = 0.68
links.new(bg.outputs["Background"], out_node.inputs["Surface"])
links.new(vol.outputs["Volume"], out_node.inputs["Volume"])

# Camera with subtle seamless circular drift
cam_data = bpy.data.cameras.new("WallCam")
cam_data.lens = 35
cam = bpy.data.objects.new("WallCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -9.0, 0.4)
cam.rotation_euler = (math.radians(88), 0, 0)

# Sculpted warm amber key spotlight sweeping through volume
light_data = bpy.data.lights.new("CathedralSun", type="SPOT")
light_data.energy = 14000
light_data.color = (1.0, 0.76, 0.44)
light_data.spot_size = math.radians(42)
light_data.spot_blend = 0.55
light = bpy.data.objects.new("CathedralSun", light_data)
scene.collection.objects.link(light)
light.location = (-4.5, -2.0, 6.2)
light.rotation_euler = (math.radians(32), math.radians(-28), 0)

# Exact per-frame circular loop over period `frames` (zero duplicate seam frame, zero Bezier clamping)
for f in range(1, frames + 1):
    ang = ((f - 1) / float(frames)) * math.tau
    light.location.x = -4.2 + math.cos(ang) * 0.65
    light.location.z = 6.2 + math.sin(ang) * 0.35
    light.keyframe_insert(data_path="location", frame=f)
    cam.location.x = math.sin(ang) * 0.18
    cam.keyframe_insert(data_path="location", frame=f)

bpy.ops.render.render(animation=True)
print(f"Forged 30s Metal volumetric plate → {out_path}")
