# The Blender forge: background loops rendered from code

Blender is free and open source (blender.org). Install it only with the owner's OK. Nothing here
runs on a Sunday morning: render loops mid-week, then they are just video files.

## 1. The loop effects (start here)

```bash
npm run forge:list
npm run forge:preview -- window_shafts             # 4 frames in under 10 s, plus a text-safety check
npm run forge:render  -- window_shafts             # 30 s loop (900 frames); about 20 min on Apple Silicon
npm run forge:render  -- embers_loop --overlay     # overlays skip the dark-centre check
```

| Effect | What it is | Use it as | Suits |
| --- | --- | --- | --- |
| `window_shafts` | A tall lancet window glows in the left wing; warm beams reach through haze and slowly breathe | Opaque background | Call to worship, Easter morning, "light of the world" |
| `embers_loop` | Warm specks rise through the side wings and fade in and out; pure black elsewhere | Overlay: `mixBlendMode: "screen"` over a scene | Prayer, candlelight, Pentecost (change the colour), quiet holds |
| `water_caustics` | Rippling light lines on a deep teal floor, bright in the wings, calm in the centre | Opaque background | Baptism, living water, the well, still waters |

What `forge:render` does, and why:

- **PNG frames first, video last.** Frames go to `out/forge/<effect>/frames-<n>/`. If Blender stops,
  run the same command again: frames already on disk are skipped.
- **Loop proof.** It renders frame N+1 on its own and compares it with frame 1. Every effect moves in
  whole cycles of the loop, so the score should be 0.00. Anything over 1 means the loop will jump.
- **Text safety.** The centre third must average 25/255 or darker, so slide words stay readable.
- **Encode.** H.264 at CRF 15 with a touch of moving grain against banding on the LED wall
  (`--alpha` gives ProRes 4444 with transparency instead).
- Output: `out/forge/<effect>/<effect>-30s.mp4`. Copy it into `public/plates/` when you choose to
  use it, then play it behind a scene with `<OffthreadVideo>` (loop it with `<Loop>`).

Options: `--frames=900` (loop length), `--engine=eevee|cycles` (EEVEE is the default and is fast;
it renders headless on Blender 5.3 from a logged-in Mac session, so use `--engine=cycles` if it
fails on yours), `--samples=64`, `--alpha`, `--overlay`.

### Writing a new effect

Copy one of the three. Each script builds its scene with `forge_lib.py` (empty scene, 1900×700,
Standard colour so gold stays gold and black stays 0, PNG output, EEVEE or Cycles on the GPU) and
gives `F.render()` an `update(frame)` function. Two rules keep loops seamless:

1. Drive every change from `F.phase(frame, frames)` (0 to 2π across the loop) with whole-number
   multiples: `sin(p)`, `sin(2 * p)`, never `sin(1.5 * p)`.
2. For noise that should flow rather than rock back and forth, move round a circle:
   cos into a spatial offset, sin into the 4D noise `W` (see `water_caustics.py`).

Keep the centre third dark (or the effect in the wings) unless the plate is for a no-text moment.
Add the new name to `NEW_EFFECTS` in `scripts/forge.mjs`.

## 2. The older Cycles plate scripts

`cathedral_dust_gold`, `obsidian_silk_waves`, `candlelit_stone`, `deep_nebula`, `cathedral_rays`,
`neural_brain_cycles`. They were written for Blender 4 and were repaired for Blender 5 (video output
needs `media_type = "VIDEO"` first; the dust script no longer uses the removed `action.fcurves`, and
its motes are keyed on every frame so the loop no longer freezes and snaps). They render straight
to MP4 with Cycles (4–15 s a frame), so they are slow and cannot resume. Prefer the loop effects above;
use these when you want that particular look.

```bash
blender --background --python forge/blender/cathedral_dust_gold.py -- \
  --out public/plates/cathedral-dust-gold-30s.mp4 --frames 900
```

Check that Blender sees the GPU: `blender --background --python forge/blender/verify_metal.py`

## 3. Optional: interactive blender-mcp

`forge/blender-mcp.json` lets an AI drive a running Blender. It is optional, and the add-on has had
security issues (CVE-2026-10688): keep it off unless you are using it, and never point it at files
you did not make.
