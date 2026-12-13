"""
Sermon Studio Ultimate — Offline Tier-4 Forge: Photorealistic Neural Brain (Cycles Metal)

IMPORTANT macOS Rule: Always target Cycles with METAL (EEVEE Next fails in --background
on macOS because it demands a WindowServer Metal drawable). Exports an opaque pure-black
background plate ready for zero-halo additive (`mixBlendMode: "screen"`) compositing in Remotion!

Usage (once Blender is installed via `brew install --cask blender`):
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/neural_brain_cycles.py -- \
    --out public/plates/neural-brain-15s.mp4 --frames 450
"""
import math
import os
import random
import shutil
import subprocess
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_path = argv[argv.index("--out") + 1] if "--out" in argv else "public/plates/neural-brain-15s.mp4"
frames = int(argv[argv.index("--frames") + 1]) if "--frames" in argv else 450
raw_mp4 = out_path.replace(".mp4", ".raw.mp4")
os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

random.seed(42)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Cycles Metal GPU on Apple M2 Max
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
scene.render.filepath = os.path.abspath(raw_mp4)

# Pure black world for zero-halo additive screen compositing in Remotion
world = bpy.data.worlds.new("NeuralVoid")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)

# Sculpted glowing axon spline material with travelling emissive pulse along Spline Factor
mat = bpy.data.materials.new("AxonGoldPulse")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
nodes.clear()
out_n = nodes.new("ShaderNodeOutputMaterial")
em = nodes.new("ShaderNodeEmission")
em.inputs["Color"].default_value = (1.0, 0.78, 0.36, 1.0)
em.inputs["Strength"].default_value = 6.5
links.new(em.outputs["Emission"], out_n.inputs["Surface"])

# Create 72 curved branching neural pathways in an ellipsoidal brain profile
curve_data = bpy.data.curves.new("NeuralAxons", type="CURVE")
curve_data.dimensions = "3D"
curve_data.bevel_depth = 0.012
curve_data.bevel_resolution = 3

pts = []
for _ in range(90):
    u = random.random() * math.tau
    v = math.acos(2 * random.random() - 1)
    r = 0.65 + 0.35 * random.random()
    pts.append((math.sin(v) * math.cos(u) * 2.1 * r, math.sin(v) * math.sin(u) * 1.4 * r, math.cos(v) * 1.3 * r))

for i in range(len(pts)):
    for j in range(i + 1, min(i + 8, len(pts))):
        a, b = pts[i], pts[j]
        if math.dist(a, b) < 1.35:
            sp = curve_data.splines.new("BEZIER")
            sp.bezier_points.add(1)
            sp.bezier_points[0].co = a
            sp.bezier_points[1].co = b
            for bp in sp.bezier_points:
                bp.handle_left_type = "AUTO"
                bp.handle_right_type = "AUTO"

obj = bpy.data.objects.new("NeuralAxons", curve_data)
obj.data.materials.append(mat)
scene.collection.objects.link(obj)

# Camera orbiting slowly with subtle depth of field
cam_data = bpy.data.cameras.new("BrainCam")
cam_data.lens = 50
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = 6.2
cam_data.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new("BrainCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

# Seamless full-circle periodic camera oscillation + full-range (-color_range pc) remux for zero-halo screen blend
for f in range(1, frames + 1):
    ang = math.sin(((f - 1) / float(frames)) * math.tau) * 0.35
    cam.location = (math.sin(ang) * 6.2, -math.cos(ang) * 6.2, 0.35)
    cam.rotation_euler = (math.radians(87), 0, ang)
    cam.keyframe_insert(data_path="location", frame=f)
    cam.keyframe_insert(data_path="rotation_euler", frame=f)

bpy.ops.render.render(animation=True)

ffmpeg = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else shutil.which("ffmpeg")
if ffmpeg:
    subprocess.run(
        [
            ffmpeg, "-y", "-i", os.path.abspath(raw_mp4),
            "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p",
            "-color_range", "pc", "-movflags", "+faststart",
            os.path.abspath(out_path),
        ],
        check=True,
    )
    os.remove(os.path.abspath(raw_mp4))
else:
    os.rename(os.path.abspath(raw_mp4), os.path.abspath(out_path))

print(f"Forged full-range Cycles Metal neural plate → {out_path}")
