# Stage 1 — Offline Series Forge (Cycles Metal GPU)

The **Series Forge** runs **once every 6–8 weeks** (mid-week, never on Sunday morning!) to pre-bake lush 30-second (`900f @ 30fps`) seamless `1900×700` Series Atmosphere Plates at `$0` marginal cost on Apple M2 Max Metal.

> **macOS Headless Rule:** Always use **Cycles (`METAL` GPU)** in headless `--background` mode. Never use EEVEE Next headlessly on macOS (it requires a macOS WindowServer context).

## 1. Install & Verify Blender Metal GPU
```bash
brew install --cask blender
/Applications/Blender.app/Contents/MacOS/Blender --background \
  --python forge/blender/verify_metal.py
```

## 2. Pre-Bake 30s Seamless Plates (`public/plates/`)
| Script | Aesthetic | Compositing Mode |
| --- | --- | --- |
| `forge/blender/cathedral_dust_gold.py` | Golden sunbeams & wing dust motes on `#000000` full-range black (`-color_range pc`) | `<OffthreadVideo style={{ mixBlendMode: "screen" }} />` (zero dark halos!) |
| `forge/blender/obsidian_silk_waves.py` | Sculpted obsidian silk folds + gold/indigo wing rim lights | Opaque background plate |
| `forge/blender/candlelit_stone.py` | Textured sanctuary limestone + gentle wing candlelight | Opaque background plate |
| `forge/blender/deep_nebula.py` | Volumetric amber & midnight-indigo creation nebula | Opaque background plate |
| `forge/blender/cathedral_rays.py` | Volumetric cathedral sanctuary light shaft | Opaque background plate |
| `forge/blender/neural_brain_cycles.py` | Cinematic Cycles neural glass-brain centerpiece | Tier-4 hero plate |

Example bake command:
```bash
/Applications/Blender.app/Contents/MacOS/Blender --background \
  --python forge/blender/cathedral_dust_gold.py -- \
  --out public/plates/cathedral-dust-gold-30s.mp4 --frames 900
```

## 3. Optional Interactive `blender-mcp` Authoring
If you want to co-design bespoke 3D plates interactively inside Blender, merge `forge/blender-mcp.json` into your MCP client config and launch Blender with the `blender-mcp` addon enabled.
