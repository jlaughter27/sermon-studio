"""
Sermon Studio Ultimate — Headless Apple Silicon Cycles Metal Verification
Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python forge/blender/verify_metal.py
"""
import os
import sys
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"

prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()

metal_devices = [d for d in prefs.devices if d.type == "METAL"]
if not metal_devices:
    print("ERROR: No Apple Metal GPU devices detected by Blender Cycles.", file=sys.stderr)
    sys.exit(1)

for d in prefs.devices:
    d.use = d.type == "METAL"
    print(f"  Device: {d.name} ({d.type}) -> enabled={d.use}")

scene.cycles.device = "GPU"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
if hasattr(scene.cycles, "denoising_use_gpu"):
    scene.cycles.denoising_use_gpu = True
scene.render.resolution_x = 1900
scene.render.resolution_y = 700
scene.render.image_settings.file_format = "PNG"

out_png = os.path.abspath("out/qa/blender-metal-check.png")
os.makedirs(os.path.dirname(out_png), exist_ok=True)
scene.render.filepath = out_png

# Minimal camera + golden sphere sanity render
cam_data = bpy.data.cameras.new("CheckCam")
cam = bpy.data.objects.new("CheckCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -6.0, 0.5)
cam.rotation_euler = (1.52, 0, 0)

bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=(0, 0, 0))
light_data = bpy.data.lights.new("Key", type="AREA")
light_data.energy = 800
light = bpy.data.objects.new("Key", light_data)
scene.collection.objects.link(light)
light.location = (3.0, -3.0, 3.0)

bpy.ops.render.render(write_still=True)
print(f"✓ Blender Cycles Metal verified! Test still -> {out_png}")
