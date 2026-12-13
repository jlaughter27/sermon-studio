"""
Sermon Studio Ultimate — Offline Plate 1: Cathedral Dust Gold (Additive Screen Overlay)
Renders 30s (900f @ 30fps) seamless 1900x700 golden dust motes over PURE #000000 black
using Cycles Metal GPU, then remuxes with FFmpeg full-range (`-color_range pc`) so
`<OffthreadVideo style={{ mixBlendMode: "screen" }} />` has zero gray lift & zero dark halos.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/cathedral_dust_gold.py -- \
    --out public/plates/cathedral-dust-gold-30s.mp4 --frames 900
"""
import math
import os
import random
import shutil
import subprocess
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_path = argv[argv.index("--out") + 1] if "--out" in argv else "public/plates/cathedral-dust-gold-30s.mp4"
frames = int(argv[argv.index("--frames") + 1]) if "--frames" in argv else 900
raw_mp4 = out_path.replace(".mp4", ".raw.mp4")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for dev in prefs.devices:
    dev.use = dev.type == "METAL"
scene.cycles.device = "GPU"
scene.cycles.samples = 32
scene.cycles.use_denoising = True
if hasattr(scene.cycles, "denoising_use_gpu"):
    scene.cycles.denoising_use_gpu = True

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
scene.render.filepath = os.path.abspath(raw_mp4)
os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

# Pure #000000 world background for additive screen compositing
world = bpy.data.worlds.new("PureBlackAdditive")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
bg.inputs["Strength"].default_value = 0.0

cam_data = bpy.data.cameras.new("DustCam")
cam_data.lens = 35
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = 8.0
cam_data.dof.aperture_fstop = 1.8
cam = bpy.data.objects.new("DustCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -8.5, 0)
cam.rotation_euler = (math.radians(90), 0, 0)

# Emissive warm gold mote material
mat = bpy.data.materials.new("GoldDustMat")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
nodes.clear()
out_n = nodes.new("ShaderNodeOutputMaterial")
em = nodes.new("ShaderNodeEmission")
em.inputs["Color"].default_value = (1.0, 0.82, 0.44, 1.0)
em.inputs["Strength"].default_value = 5.5
links.new(em.outputs["Emission"], out_n.inputs["Surface"])

# Seeded dust motes concentrated toward outer wings (keeping center calm)
rng = random.Random(2026)
for i in range(120):
    wing_side = -1 if i % 2 == 0 else 1
    base_x = wing_side * rng.uniform(1.8, 6.4) if i < 92 else rng.uniform(-1.8, 1.8)
    base_y = rng.uniform(-3.0, 4.0)
    base_z = rng.uniform(-2.2, 2.2)
    radius = rng.uniform(0.015, 0.055)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=radius, location=(base_x, base_y, base_z))
    mote = bpy.context.active_object
    mote.data.materials.append(mat)

    phase = rng.uniform(0, math.tau)
    amp_x = rng.uniform(0.12, 0.35)
    amp_z = rng.uniform(0.15, 0.42)
    # Exact C-infinity periodic keyframes over period `frames` (frame(frames + 1) === frame(1), zero duplicate seam frame!)
    # Keyed on every frame (Blender 5 removed action.fcurves, and keys every 15 frames froze the
    # last 14 frames and snapped at the loop point).
    for f in range(1, frames + 1):
        ang = ((f - 1) / float(frames)) * math.tau + phase
        mote.location = (base_x + math.cos(ang) * amp_x, base_y, base_z + math.sin(ang) * amp_z)
        mote.keyframe_insert(data_path="location", frame=f)

bpy.ops.render.render(animation=True)

# Remux with full-range color (`-color_range pc`) so black stays true #000000 in screen blend mode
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

print(f"✓ Forged full-range additive plate -> {out_path}")
