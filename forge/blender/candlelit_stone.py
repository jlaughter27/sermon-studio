"""
Sermon Studio Ultimate — Offline Plate 3: Candlelit Sanctuary Stone (Cycles Metal)
Renders a seamless 30s (900f @ 30fps) 1900x700 textured limestone sanctuary wall
with gentle periodic candlelight flicker in the outer wings and calm low-luma center.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/candlelit_stone.py -- \
    --out public/plates/candlelit-stone-30s.mp4 --frames 900
"""
import math
import os
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_path = argv[argv.index("--out") + 1] if "--out" in argv else "public/plates/candlelit-stone-30s.mp4"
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

# Procedural bumped limestone wall
bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 1.5, 0), rotation=(math.radians(90), 0, 0))
wall = bpy.context.active_object
mat = bpy.data.materials.new("LimestoneMat")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.08, 0.068, 0.056, 1.0)
bsdf.inputs["Roughness"].default_value = 0.86

noise = nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 8.5
noise.inputs["Detail"].default_value = 10.0
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.35
links.new(noise.outputs["Fac"], bump.inputs["Height"])
links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
wall.data.materials.append(mat)

cam_data = bpy.data.cameras.new("StoneCam")
cam_data.lens = 35
cam = bpy.data.objects.new("StoneCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -6.8, 0)
cam.rotation_euler = (math.radians(90), 0, 0)

# Dual wing candles with strictly periodic harmonic flicker
candles = []
for side in (-5.6, 5.6):
    ldata = bpy.data.lights.new(f"Candle_{side}", type="POINT")
    ldata.color = (1.0, 0.62, 0.24)
    ldata.shadow_soft_size = 0.45
    lobj = bpy.data.objects.new(f"Candle_{side}", ldata)
    scene.collection.objects.link(lobj)
    lobj.location = (side, -0.8, -1.6)
    candles.append((lobj, ldata, side))

# Exact periodic per-frame evaluation over period `frames` (zero duplicate seam frame, zero Bezier tangent flatten)
for f in range(1, frames + 1):
    ang = ((f - 1) / float(frames)) * math.tau
    for idx, (lobj, ldata, side) in enumerate(candles):
        phase = idx * 1.9
        ldata.energy = 420.0 + 65.0 * math.sin(ang * 3 + phase) + 28.0 * math.cos(ang * 7 - phase)
        ldata.keyframe_insert(data_path="energy", frame=f)
        lobj.location.z = -1.6 + 0.08 * math.sin(ang * 2 + phase)
        lobj.keyframe_insert(data_path="location", frame=f)

bpy.ops.render.render(animation=True)
print(f"✓ Forged 30s Candlelit Stone plate -> {out_path}")
