"""
Shared base for the forge's loop effects (Blender 5.x, headless).

Each effect script builds its scene and returns update(frame); this module renders frames as a
resumable 16-bit PNG sequence (a crash or a second Blender process just picks up where it left off).
`scripts/forge.mjs` encodes the sequence and checks the loop and the centre brightness.

Arguments after "--":
  --out <folder>        where the PNG frames go
  --frames <n>          loop length in frames (default 900 = 30 s at 30 fps)
  --only <list>         render just these frames, e.g. 1,450,901 (previews and loop checks)
  --engine eevee|cycles (default eevee: about 0.5–2 s a frame on Apple Silicon)
  --samples <n>         render samples
  --width / --height    canvas (default 1900 × 700)
  --alpha               transparent background (for overlays)
"""
import math
import os
import sys

import bpy


def args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

    def get(name, default=None):
        return argv[argv.index(name) + 1] if name in argv else default

    only = get("--only")
    return {
        "out": os.path.abspath(get("--out", "out/forge/frames")),
        "frames": int(get("--frames", "900")),
        "only": [int(x) for x in only.split(",")] if only else None,
        "engine": get("--engine", "eevee"),
        "samples": int(get("--samples", "0")) or None,
        "width": int(get("--width", "1900")),
        "height": int(get("--height", "700")),
        "alpha": "--alpha" in argv,
    }


def setup(a):
    """Empty scene, resolution, colour, engine and output, from the parsed args."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = a["width"], a["height"]
    s.render.resolution_percentage = 100
    s.render.fps = 30
    s.frame_start, s.frame_end = 1, a["frames"]
    s.render.image_settings.media_type = "IMAGE"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_depth = "16"
    s.render.image_settings.color_mode = "RGBA" if a["alpha"] else "RGB"
    s.render.film_transparent = a["alpha"]
    # Standard keeps gold gold (AgX bleaches bright warm colours toward white) and black at 0.
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    world = bpy.data.worlds.new("World")
    s.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)
    if a["engine"] == "cycles":
        s.render.engine = "CYCLES"
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "METAL"
        s.cycles.device = "GPU"
        s.cycles.samples = a["samples"] or 128
        s.cycles.use_adaptive_sampling = True
        s.cycles.adaptive_threshold = 0.02
        s.cycles.use_denoising = True
        if hasattr(s.cycles, "denoising_use_gpu"):
            s.cycles.denoising_use_gpu = True
        s.cycles.seed = 7
        s.cycles.max_bounces = 6
        s.cycles.sample_clamp_indirect = 6
    else:
        s.render.engine = "BLENDER_EEVEE"
        s.eevee.taa_render_samples = a["samples"] or 64
        for name, value in (("use_volumetric_shadows", True), ("volumetric_tile_size", "4")):
            if hasattr(s.eevee, name):
                setattr(s.eevee, name, value)
    return s


def camera(s, location=(0, -15, 0.5), rotation=(90, 0, 0), lens=30):
    cd = bpy.data.cameras.new("Camera")
    cd.lens = lens
    cam = bpy.data.objects.new("Camera", cd)
    s.collection.objects.link(cam)
    cam.location = location
    cam.rotation_euler = tuple(math.radians(r) for r in rotation)
    s.camera = cam
    return cam


def emission_material(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def phase(frame, frames):
    """0 → 2π over the loop, so frame `frames + 1` is exactly frame 1."""
    return (frame - 1) / float(frames) * math.tau


def render(s, a, update):
    """Render each frame (skipping ones already on disk) through update(frame)."""
    os.makedirs(a["out"], exist_ok=True)
    todo = a["only"] or list(range(1, a["frames"] + 1))
    for f in todo:
        path = os.path.join(a["out"], f"{f:04d}.png")
        if os.path.exists(path) and os.path.getsize(path) > 0:
            continue
        update(f)
        s.frame_set(f)
        s.render.filepath = path
        bpy.ops.render.render(write_still=True)
    print(f"FORGE_DONE {len(todo)} frames → {a['out']}")
