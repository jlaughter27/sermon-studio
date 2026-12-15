"""Shared helpers for the five Sermon Studio Blender showcase films (Blender 5.3+, EEVEE).

Run through `npm run showcase:blender` (scripts/showcase-blender.mjs), which calls:
  blender -b --factory-startup -P blender-showcase/<scene>.py -- --out DIR [--preview] [--frames=1,40,80]
Every scene is deterministic (seeded), ends on a still picture, and is framed for a
1900x700 LED wall with a calm area for the title that Remotion sets on top.
"""
import math
import os
import random
import sys
import time

import bpy
from mathutils import Euler, Vector

WALL_W, WALL_H = 1900, 700


# ── command line ────────────────────────────────────────────────────────────
def args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {"out": None, "preview": False, "frames": None, "samples": None}
    for a in argv:
        if a == "--preview":
            opts["preview"] = True
        elif a.startswith("--out="):
            opts["out"] = a.split("=", 1)[1]
        elif a.startswith("--frames="):
            opts["frames"] = [int(x) for x in a.split("=", 1)[1].split(",") if x.strip()]
        elif a.startswith("--samples="):
            opts["samples"] = int(a.split("=", 1)[1])
    if not opts["out"]:
        raise SystemExit("showcase: --out=DIR is required")
    return opts


# ── easing ──────────────────────────────────────────────────────────────────
def clamp01(x):
    return max(0.0, min(1.0, x))


def smooth(x):
    x = clamp01(x)
    return x * x * x * (x * (x * 6 - 15) + 10)


def ease_out(x, power=3):
    return 1 - (1 - clamp01(x)) ** power


def ease_in_out(x):
    x = clamp01(x)
    return 4 * x * x * x if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def window(frame, start, end):
    """0 before start, 1 after end, linear between."""
    return clamp01((frame - start) / max(1e-6, end - start))


# ── scene ───────────────────────────────────────────────────────────────────
def reset(seed=7):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)
    return bpy.context.scene


def use_cycles(scene, opts, samples=160, bounces=8):
    """Film-quality path tracing on the GPU (Metal on Apple Silicon; OptiX/CUDA/HIP elsewhere), denoised."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            scene.cycles.device = "GPU"
            break
    cy = scene.cycles
    cy.samples = opts["samples"] or (24 if opts["preview"] else samples)
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02 if opts["preview"] else 0.008
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.max_bounces = bounces
    cy.volume_bounces = 2
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.blur_glossy = 1.0
    scene.render.use_persistent_data = True  # keeps the scene on the GPU between frames
    return scene


def setup_render(scene, frames, opts, samples=64, motion_blur=True, look="Punchy", exposure=0.0, engine="EEVEE"):
    r = scene.render
    r.engine = "CYCLES" if engine == "CYCLES" else "BLENDER_EEVEE"
    if engine == "CYCLES":
        use_cycles(scene, opts, samples=samples)
    r.resolution_x, r.resolution_y = WALL_W, WALL_H
    r.resolution_percentage = 50 if opts["preview"] else 100
    r.fps = 30
    scene.frame_start, scene.frame_end = 1, frames
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    r.image_settings.color_depth = "8"
    r.use_motion_blur = motion_blur and not opts["preview"]
    r.motion_blur_shutter = 0.5
    ee = scene.eevee
    ee.taa_render_samples = opts["samples"] or (16 if opts["preview"] else samples)
    ee.use_raytracing = True
    ee.use_shadows = True
    ee.use_volumetric_shadows = True
    ee.volumetric_tile_size = "4" if opts["preview"] else "2"
    ee.volumetric_samples = 48 if opts["preview"] else 96
    ee.volumetric_shadow_samples = 16
    ee.use_fast_gi = True
    vs = scene.view_settings
    vs.view_transform = "AgX"
    for name in (look, f"AgX - {look}"):
        try:
            vs.look = name
            break
        except TypeError:
            continue
    vs.exposure = exposure
    return scene


def world(scene, color=(0, 0, 0), strength=1.0):
    w = bpy.data.worlds.new("World")
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*color, 1)
    bg.inputs["Strength"].default_value = strength
    return w


def bloom(scene, strength=0.5, threshold=1.0, size=0.7, kind="Bloom", saturation=1.0):
    """Glow on bright parts (compositor Glare). Blender 5 compositor uses a node group."""
    ng = bpy.data.node_groups.new("ShowcaseComp", "CompositorNodeTree")
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = ng.nodes.new("CompositorNodeRLayers")
    gl = ng.nodes.new("CompositorNodeGlare")
    out = ng.nodes.new("NodeGroupOutput")
    gl.inputs["Type"].default_value = kind
    for key, val in (("Strength", strength), ("Threshold", threshold), ("Size", size), ("Saturation", saturation)):
        if key in gl.inputs:
            gl.inputs[key].default_value = val
    ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
    ng.links.new(gl.outputs["Image"], out.inputs[0])
    scene.compositing_node_group = ng
    scene.render.use_compositing = True
    return gl


# ── objects ─────────────────────────────────────────────────────────────────
def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def camera(loc, target, lens=35, dof=None):
    cam = bpy.data.cameras.new("Camera")
    cam.lens = lens
    cam.clip_start, cam.clip_end = 0.05, 500
    if dof:
        cam.dof.use_dof = True
        cam.dof.focus_distance = dof[0]
        cam.dof.aperture_fstop = dof[1]
    obj = link(bpy.data.objects.new("Camera", cam))
    obj.location = loc
    look_at(obj, target)
    bpy.context.scene.camera = obj
    return obj


def light(kind, loc, energy, color=(1, 1, 1), size=1.0, target=None, spot=None, name=None):
    data = bpy.data.lights.new(name or kind, kind)
    data.energy = energy
    data.color = color
    if kind == "AREA":
        data.size = size
    elif kind in ("POINT", "SPOT"):
        data.shadow_soft_size = size
    elif kind == "SUN":
        data.angle = size
    if spot and kind == "SPOT":
        data.spot_size, data.spot_blend = spot
    obj = link(bpy.data.objects.new(name or kind, data))
    obj.location = loc
    if target is not None:
        look_at(obj, target)
    return obj


def principled(name, color, rough=0.5, metal=0.0, emission=None, strength=0.0, spec=0.5, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = spec
    if emission is not None:
        b.inputs["Emission Color"].default_value = (*emission, 1)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    return m


def emissive(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1)
    e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs["Surface"])
    return m


def volume_box(name, size, loc=(0, 0, 0), density=0.02, color=(1, 1, 1), anisotropy=0.5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    m = bpy.data.materials.new(name + "Mat")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    v = nt.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Density"].default_value = density
    v.inputs["Color"].default_value = (*color, 1)
    v.inputs["Anisotropy"].default_value = anisotropy
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(v.outputs[0], o.inputs["Volume"])
    obj.data.materials.append(m)
    return obj, v


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def key_path(target, path, values, index=-1):
    """values: list of (frame, value). Inserts keyframes and makes them linear (values are pre-eased)."""
    for f, v in values:
        if index >= 0:
            getattr(target, path)[index] = v
        else:
            setattr(target, path, v)
        target.keyframe_insert(data_path=path, frame=f, index=index)
    anim = target.animation_data if hasattr(target, "animation_data") else None
    if anim and anim.action:
        for fc in _fcurves(anim.action):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"


def _fcurves(action):
    if hasattr(action, "fcurves"):
        return action.fcurves
    out = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                out.extend(bag.fcurves)
    return out


def sample(fn, frames, step=1):
    """[(frame, fn(frame)) ...] for baking eased curves into linear keys."""
    return [(f, fn(f)) for f in range(1, frames + 1, step)] + ([(frames, fn(frames))] if (frames - 1) % step else [])


# ── render ──────────────────────────────────────────────────────────────────
def render(scene, opts, frame_map=None, label="scene", before=None):
    """Render every frame (or --frames) as PNG into --out. frame_map maps output frame -> scene frame;
    before(output_frame) runs after the frame is set (for things timed to the output, like a camera)."""
    out = os.path.abspath(opts["out"])
    os.makedirs(out, exist_ok=True)
    frames = opts["frames"] or list(range(scene.frame_start, scene.frame_end + 1))
    t0 = time.time()
    for i, f in enumerate(frames):
        scene.frame_set(frame_map(f) if frame_map else f)
        if before:
            before(f)
        scene.render.filepath = os.path.join(out, f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        done = i + 1
        per = (time.time() - t0) / done
        print(f"SHOWCASE {label} frame {f} ({done}/{len(frames)}) {per:.1f}s/frame", flush=True)
    print(f"SHOWCASE {label} done in {time.time() - t0:.0f}s", flush=True)


# ── photoreal building blocks (Cycles): scanned materials, photographed skies, mist ─
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")


def asset(name, filename):
    folder = name[: -len("_clean")] if name.endswith("_clean") else name  # cleaned skies live beside their source
    path = os.path.join(ASSETS, folder, filename)
    if not os.path.exists(path):
        raise SystemExit(f"showcase: missing {name}/{filename}. Run: npm run showcase:assets")
    return path


def hdri_world(scene, name, rot_z=0.0, strength=1.0):
    """A photographed sky (Poly Haven .hdr) as background and light, turned by rot_z radians."""
    w = bpy.data.worlds.new("World")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, rot_z)
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(asset(name, f"{name}_2k.hdr"))
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    bg = nt.nodes["Background"]
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    return w, env, bg


def clean_sky(name, above_deg=4.0, radius=5, u_range=(0.0, 1.0)):
    """Writes <name>_clean_2k.hdr: thin near-horizontal dark lines (power lines) removed from one patch of open
    sky (above `above_deg`, across u_range of the map width), leaving trees and the sun untouched. Cached."""
    import numpy as np

    out = os.path.join(ASSETS, name, f"{name}_clean_2k.hdr")
    if os.path.exists(out):
        return f"{name}_clean"
    img = bpy.data.images.load(asset(name, f"{name}_2k.hdr"))
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[..., :3]
    def spread(a, op, axis):
        out = a.copy()
        for d in range(1, radius + 1):
            out = op(out, op(np.roll(a, d, axis), np.roll(a, -d, axis)))
        return out

    # vertical-only morphological closing (brighten then darken back, up and down only): removes
    # near-horizontal dark lines thinner than the window (wires), while trees, hills and the sun keep
    # their outline exactly. A square window boxed off the treetops into blocks, so it is not used.
    closed = spread(rgb, np.maximum, 0)
    best = spread(closed, np.minimum, 0)
    row = int((0.5 + math.radians(above_deg) / math.pi) * h)  # Blender rows run bottom to top
    c0, c1 = int(u_range[0] * w), int(u_range[1] * w)

    # Treetops that rise above `row` are left alone: the closing would streak a leafy crown into a
    # ghostly block. A crown is dark against the open sky a few degrees higher and is taller than a
    # wire, so per column we find the top of anything dark and more than 7 px tall, and start below it.
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    band = row + int(math.radians(4.0) / math.pi * h)  # crowns are searched up to 4 degrees above row
    sky_ref = np.median(lum[band + 4 : band + 16], axis=0)
    dark = lum < 0.55 * sky_ref[None, :]
    def vbool(m, op, r):
        out = m.copy()
        for d in range(1, r + 1):
            out = op(out, op(np.roll(m, d, 0), np.roll(m, -d, 0)))
        return out
    tall = vbool(vbool(dark, np.logical_and, 3), np.logical_or, 3)  # wires are thinner than this
    sub = tall[row:band]
    found = sub.any(axis=0)
    top = np.where(found, row + sub.shape[0] - 1 - np.argmax(sub[::-1], axis=0) + 4, row)
    top = np.max(np.stack([np.roll(top, d) for d in range(-3, 4)]), axis=0)  # cover the crown's edges
    rows = np.arange(h)[:, None]
    keep = (rows >= top[None, :]) & (rows >= row)
    keep[:, :c0] = False
    keep[:, c1:] = False
    rgb[keep] = best[keep]
    px[..., :3] = rgb
    img.pixels = px.ravel()
    img.filepath_raw = out
    img.file_format = "HDR"
    img.save()
    return f"{name}_clean"


def hdri_sun(name):
    """(elevation, direction in the unrotated map) of the brightest pixel: the sun or moon."""
    import numpy as np

    img = bpy.data.images.load(asset(name, f"{name}_2k.hdr"), check_existing=True)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    lum = px @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    ys, xs = np.nonzero(lum >= lum.max() * 0.5)  # centre of the brightest area (a clipped sun is a blob)
    wts = lum[ys, xs]
    y, x = float((ys * wts).sum() / wts.sum()), float((xs * wts).sum() / wts.sum())
    elev = (y / h - 0.5) * math.pi
    theta = math.pi - 2 * math.pi * (x / w)  # Blender's equirect: u = (pi - atan2(y, -x)) / 2pi
    return elev, Vector((math.cos(theta), math.sin(theta), 0)).normalized()  # measured: the map is mirrored in x


def turn_sky_toward(sun_dir_map, view_dir):
    """Z rotation for hdri_world so the map's sun appears in the horizontal direction view_dir."""
    a_sun = math.atan2(sun_dir_map.y, sun_dir_map.x)
    a_view = math.atan2(view_dir.y, view_dir.x)
    return a_sun - a_view


def pbr(name, tex, scale=1.0, disp=0.0, randomize=True, tint=None, bump=1.0, wear=False, lumps=0.0):
    """Scanned Poly Haven material, box-projected in object space (no UVs needed), with real height."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    tc = t.nodes.new("ShaderNodeTexCoord")
    co = tc.outputs["Object"]
    if randomize:  # every object shows a different part of the scan
        info = t.nodes.new("ShaderNodeObjectInfo")
        off = t.nodes.new("ShaderNodeVectorMath")
        off.operation = "MULTIPLY_ADD"
        t.links.new(info.outputs["Random"], off.inputs[0])
        off.inputs[1].default_value = (17.0, 23.0, 11.0)
        t.links.new(tc.outputs["Object"], off.inputs[2])
        co = off.outputs["Vector"]
    mp = t.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / scale,) * 3
    t.links.new(co, mp.inputs["Vector"])

    def img(kind, ext, colour):
        n = t.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(asset(tex, f"{tex}_{kind}_2k.{ext}"), check_existing=True)
        n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        n.projection = "BOX"
        n.projection_blend = 0.3
        t.links.new(mp.outputs["Vector"], n.inputs["Vector"])
        return n

    diff, rough, nor, height = img("diff", "jpg", True), img("rough", "jpg", False), img("nor_gl", "jpg", False), img("disp", "png", False)
    colour = diff.outputs["Color"]
    if tint:
        mix = t.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        t.links.new(colour, mix.inputs["A"])
        mix.inputs["B"].default_value = (*tint, 1)
        colour = mix.outputs["Result"]
    if not randomize:  # one big surface: warp the coordinates and add soft large patches, so no repeat shows
        warp_tc = t.nodes.new("ShaderNodeTexCoord")
        warp = t.nodes.new("ShaderNodeTexNoise")
        warp.inputs["Scale"].default_value = 0.12
        t.links.new(warp_tc.outputs["Object"], warp.inputs["Vector"])
        wsub = t.nodes.new("ShaderNodeVectorMath")
        wsub.operation = "SUBTRACT"
        t.links.new(warp.outputs["Color"], wsub.inputs[0])
        wsub.inputs[1].default_value = (0.5, 0.5, 0.5)
        wadd = t.nodes.new("ShaderNodeVectorMath")
        wadd.operation = "MULTIPLY_ADD"
        t.links.new(wsub.outputs["Vector"], wadd.inputs[0])
        wadd.inputs[1].default_value = (scale * 1.6, scale * 1.6, 0.0)
        t.links.new(warp_tc.outputs["Object"], wadd.inputs[2])
        t.links.new(wadd.outputs["Vector"], mp.inputs["Vector"])
        tc2 = t.nodes.new("ShaderNodeTexCoord")
        patches = t.nodes.new("ShaderNodeTexNoise")
        patches.inputs["Scale"].default_value = 0.04
        patches.inputs["Detail"].default_value = 3
        t.links.new(tc2.outputs["Object"], patches.inputs["Vector"])
        shade = t.nodes.new("ShaderNodeMapRange")
        shade.inputs["To Min"].default_value = 0.72
        shade.inputs["To Max"].default_value = 1.12
        t.links.new(patches.outputs["Fac"], shade.inputs["Value"])
        vary = t.nodes.new("ShaderNodeMix")
        vary.data_type = "RGBA"
        vary.blend_type = "MULTIPLY"
        vary.inputs["Factor"].default_value = 1.0
        t.links.new(colour, vary.inputs["A"])
        t.links.new(shade.outputs["Result"], vary.inputs["B"])
        colour = vary.outputs["Result"]
    if wear:  # weathered stone: worn, paler edges and dark grime in the crevices
        geo = t.nodes.new("ShaderNodeNewGeometry")
        edge = t.nodes.new("ShaderNodeMapRange")
        edge.inputs["From Min"].default_value = 0.5
        edge.inputs["From Max"].default_value = 0.56
        edge.inputs["To Min"].default_value = 1.0
        edge.inputs["To Max"].default_value = 1.35
        t.links.new(geo.outputs["Pointiness"], edge.inputs["Value"])
        ao = t.nodes.new("ShaderNodeAmbientOcclusion")
        ao.inputs["Distance"].default_value = 0.08
        grime = t.nodes.new("ShaderNodeMapRange")
        grime.inputs["To Min"].default_value = 0.62
        grime.inputs["To Max"].default_value = 1.0
        t.links.new(ao.outputs["AO"], grime.inputs["Value"])
        f = t.nodes.new("ShaderNodeMath")
        f.operation = "MULTIPLY"
        t.links.new(edge.outputs["Result"], f.inputs[0])
        t.links.new(grime.outputs["Result"], f.inputs[1])
        wmix = t.nodes.new("ShaderNodeMix")
        wmix.data_type = "RGBA"
        wmix.blend_type = "MULTIPLY"
        wmix.inputs["Factor"].default_value = 1.0
        t.links.new(colour, wmix.inputs["A"])
        wcol = t.nodes.new("ShaderNodeCombineColor")
        for k in ("Red", "Green", "Blue"):
            t.links.new(f.outputs[0], wcol.inputs[k])
        t.links.new(wcol.outputs["Color"], wmix.inputs["B"])
        colour = wmix.outputs["Result"]
    t.links.new(colour, b.inputs["Base Color"])
    t.links.new(rough.outputs["Color"], b.inputs["Roughness"])
    nm = t.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = bump
    t.links.new(nor.outputs["Color"], nm.inputs["Color"])
    t.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    if disp > 0:
        d = t.nodes.new("ShaderNodeDisplacement")
        d.inputs["Scale"].default_value = disp
        d.inputs["Midlevel"].default_value = 0.5
        h_out = height.outputs["Color"]
        if lumps > 0:  # uneven faces: low, broad bumps on top of the scan's detail
            ln = t.nodes.new("ShaderNodeTexNoise")
            ln.inputs["Scale"].default_value = 2.2 / max(scale, 0.1) * 3
            ln.inputs["Detail"].default_value = 4
            t.links.new(co, ln.inputs["Vector"])
            hadd = t.nodes.new("ShaderNodeMath")
            hadd.operation = "MULTIPLY_ADD"
            t.links.new(ln.outputs["Fac"], hadd.inputs[0])
            hadd.inputs[1].default_value = lumps / max(disp, 1e-4)
            t.links.new(height.outputs["Color"], hadd.inputs[2])
            h_out = hadd.outputs[0]
        t.links.new(h_out, d.inputs["Height"])
        t.links.new(d.outputs["Displacement"], t.nodes["Material Output"].inputs["Displacement"])
        m.displacement_method = "BOTH"
    return m


def fine_detail(obj, pixel=1.5, simple=True):
    """Adaptive subdivision so material height becomes real geometry, as fine as the camera needs."""
    cy = bpy.context.scene.cycles
    if hasattr(cy, "feature_set"):  # Blender 4.x needs the experimental set; 5.x has it on the modifier
        cy.feature_set = "EXPERIMENTAL"
    mod = obj.modifiers.new("Detail", "SUBSURF")
    mod.subdivision_type = "SIMPLE" if simple else "CATMULL_CLARK"
    mod.levels = 0
    if hasattr(mod, "use_adaptive_subdivision"):
        mod.use_adaptive_subdivision = True
        mod.adaptive_pixel_size = pixel
    else:
        obj.cycles.use_adaptive_subdivision = True
    return mod


def composite(scene, mist=None, glow=None):
    """Compositor: optional mist (atmospheric depth from the mist pass) then optional glow.
    mist = (colour, start_m, depth_m, amount); glow = dict(strength, threshold, size)."""
    ng = bpy.data.node_groups.new("ShowcaseComp", "CompositorNodeTree")
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = ng.nodes.new("CompositorNodeRLayers")
    out = ng.nodes.new("NodeGroupOutput")
    image = rl.outputs["Image"]
    if mist:
        colour, start, depth, amount = mist
        scene.view_layers[0].use_pass_mist = True
        scene.world.mist_settings.start = start
        scene.world.mist_settings.depth = depth
        scene.world.mist_settings.falloff = "QUADRATIC"
        amt = ng.nodes.new("ShaderNodeMath")
        amt.operation = "MULTIPLY"
        ng.links.new(rl.outputs["Mist"], amt.inputs[0])
        amt.inputs[1].default_value = amount
        mix = ng.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        ng.links.new(amt.outputs[0], mix.inputs["Factor"])
        ng.links.new(image, mix.inputs["A"])
        mix.inputs["B"].default_value = (*colour, 1)
        image = mix.outputs["Result"]
    if glow:
        gl = ng.nodes.new("CompositorNodeGlare")
        gl.inputs["Type"].default_value = glow.get("kind", "Bloom")
        for key in ("Strength", "Threshold", "Size"):
            if key.lower() in glow and key in gl.inputs:
                gl.inputs[key].default_value = glow[key.lower()]
        ng.links.new(image, gl.inputs["Image"])
        image = gl.outputs["Image"]
    ng.links.new(image, out.inputs[0])
    scene.compositing_node_group = ng
    scene.render.use_compositing = True
    return {"mist": amt if mist else None}
