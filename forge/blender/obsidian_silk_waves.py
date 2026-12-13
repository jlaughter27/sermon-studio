"""
Sermon Studio Ultimate — Offline Plate 2: Obsidian Silk Waves (Cycles Metal)
Renders a seamless 30s (900f @ 30fps) 1900x700 architectural dark obsidian silk surface
lit by warm gold rim lights, strictly looping frame 1 === frame 900.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/obsidian_silk_waves.py -- \
    --out public/plates/obsidian-silk-waves-30s.mp4 --frames 900
"""
import math
import os
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_path = argv[argv.index("--out") + 1] if "--out" in argv else "public/plates/obsidian-silk-waves-30s.mp4"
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

world = bpy.data.worlds.new("ObsidianWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.008, 0.010, 0.014, 1.0)
bg.inputs["Strength"].default_value = 0.8

# Subdivided flowing silk ribbon plane
bpy.ops.mesh.primitive_grid_add(x_subdivisions=96, y_subdivisions=42, size=14.0, location=(0, 0, -0.4))
silk = bpy.context.active_object
silk.scale = (1.6, 0.8, 1.0)
bpy.ops.object.shade_smooth()

mat = bpy.data.materials.new("ObsidianSilkMat")
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.025, 0.032, 0.048, 1.0)
bsdf.inputs["Metallic"].default_value = 0.45
bsdf.inputs["Roughness"].default_value = 0.28
silk.data.materials.append(mat)

# Strictly periodic wave modifier (exact integer BU wavelengths over `frames` + pre-primed across full 14 BU grid)
wave = silk.modifiers.new("SilkWave", type="WAVE")
wave.height = 0.42
wave.width = 2.4
wave.narrowness = 1.6
cycles = 4
wavelength = 2.0 * wave.width  # 4.8 BU crest-to-crest in Blender MOD_wave
wave.speed = (cycles * wavelength) / frames
frames_per_cycle = frames / cycles
min_prime_cycles = math.ceil(math.hypot(7.0, 7.0) / wavelength) + 1
wave.time_offset = -(min_prime_cycles * frames_per_cycle)

cam_data = bpy.data.cameras.new("SilkCam")
cam_data.lens = 42
cam = bpy.data.objects.new("SilkCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -7.2, 3.6)
cam.rotation_euler = (math.radians(64), 0, 0)

# Warm gold rim lights on left & right wings
for side, color in [(-6.5, (1.0, 0.78, 0.42)), (6.5, (0.36, 0.58, 0.92))]:
    ldata = bpy.data.lights.new(f"Rim_{side}", type="AREA")
    ldata.energy = 3200
    ldata.size = 4.5
    ldata.color = color
    lobj = bpy.data.objects.new(f"Rim_{side}", ldata)
    scene.collection.objects.link(lobj)
    lobj.location = (side, 2.5, 3.2)
    lobj.rotation_euler = (math.radians(58), 0, math.radians(150 if side < 0 else -150))

bpy.ops.render.render(animation=True)
print(f"✓ Forged 30s Obsidian Silk Waves plate -> {out_path}")
