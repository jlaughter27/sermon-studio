# Photorealistic 2.5D Cinema Plate System (Build Write-Up)

This pipeline lets **Sermon Studio Ultimate** deliver **cinema-grade, ultra-realistic visuals** (ARRI Alexa / 70mm film look) on the Sample `1900×700` LED wall **without** burning \$50+ on raw Veo API calls.

Instead of paying per-second for full video generation on every slide, we pair **ultra-realistic wing-framed photographic plates** with real-time **2.5D camera dolly, WebGL2 volumetric lighting, organic `@remotion/noise` candlelight flicker, depth-layered dust motes, 24k metallic foil, and Tegaki calligraphy** inside Remotion.

---

## 1. Flagship Starter Plates (Built & Ready in `public/plates/`)

All three plates are pre-ingested at `2200×810` (giving clean margin for smooth 2.5D camera drift) and showcased in Remotion Studio under **`10-Photorealistic-Plates`** (`src/samples/PhotorealisticSamples.tsx`):

| Plate File | Lighting Preset (`plateLighting`) | Scrim (`plateScrim`) | Ideal Sermon Use | Reference Demo |
|---|---|---|---|---|
| `plates/bethlehem-lantern.jpg` | `candlelight` | `dark` | Advent, light in darkness, quiet scripture, night reflection | `P01-Photo-Bethlehem-Lantern` (`out/photo-plates/P01-Photo-Bethlehem-Lantern.mp4`) |
| `plates/cave-dawn.jpg` | `dawn-rays` | `light` | Easter, resurrection, hope, new beginnings, Old Testament mountain/canyon themes | `P02-Photo-Empty-Tomb-Dawn` (`out/photo-plates/P02-Photo-Empty-Tomb-Dawn.mp4`) |
| `plates/scholar-desk.jpg` | `warm-desk` | `none` | Word studies, epistles, Psalm meditations, handwriting directly on parchment | `P03-Photo-Scholar-Desk` (`out/photo-plates/P03-Photo-Scholar-Desk.mp4`) |

---

## 2. How to Use It in Any Sunday Sermon Deck

`"photorealistic-cinema-plate"` is a **first-class Zod-validated layout** in `src/core/schema.ts` and `src/layouts/DeckRenderer.tsx` (with full multi-target support for `1900×700` LED wall, `1920×1080` livestream lower-thirds, and `1080×1920` social cards):

```ts
{
  id: "PEACE-08-Lantern",
  layout: "photorealistic-cinema-plate",
  mediaSrc: "plates/bethlehem-lantern.jpg",
  plateLighting: "candlelight", // "candlelight" | "dawn-rays" | "warm-desk"
  plateScrim: "dark",           // "dark" | "light" | "none"
  script: "the light shines in the darkness",
  lines: [
    "AND THE DARKNESS HAS NOT",
    "*OVERCOME IT.*",
  ],
  reference: "JOHN 1:5 · ESV",
}
```

---

## 3. Mandatory Art-Direction Rule for New Plates (`1900×700` Safe Box)

Whenever generating a new photorealistic plate (in chat, via Nano Banana, or in Google Flow), **always compose for the Sample 23%/10% safe box (`x ∈ [437, 1463], y ∈ [70, 630]`)**:
- **Far Left 23–24% & Far Right 23–24% Wings:** Place hero physical subjects, architectural framing, lanterns, stone arches, foliage, candles, scrolls, or props.
- **Center 52–54% Safe Zone:** Keep calm, softly blurred, unobstructed atmosphere (velvet night sky, misty sunrise, or blank antique parchment) so typography stays effortlessly legible from the back row.
- **Strict negative rules:** No text, no letters, no handwriting, no watermarks, no logos.

---

## 4. Three Sanctioned Ways to Add New Plates

### A. In-Chat Generation (Antigravity — \$0 Extra API Spend)
Ask Antigravity to generate a wing-framed 16:9 cinema still for your upcoming series, copy it to `public/plates/inbox/`, and run `npm run ingest:plates`.

### B. Claimed Google AI Studio Monthly Credits (`Nano Banana` — ~\$0.04/plate)
1. Claim your monthly Google AI Pro/Ultra credits at `https://aistudio.google.com/` (**Left Sidebar → Claim monthly credits**).
2. Copy `.env.example` → `.env.local` (gitignored) and set `GEMINI_API_KEY=...`.
3. Run the cost-guarded generator (dry-run by default):
   ```bash
   npm run gen:plate -- "weathered Galilean wooden boat bow on calm dawn sea" --name=galilee-dawn
   npm run gen:plate -- "weathered Galilean wooden boat bow on calm dawn sea" --name=galilee-dawn --confirm-cost
   ```

### C. Google Flow `Veo 3` Video Loops (Included Subscription Flow Credits — \$0 Extra API Spend)
1. Generate 2–3 wing-framed 8-second Veo 3 clips inside Google Flow using your existing subscription credits.
2. Drop the downloaded `.mp4` files into `public/plates/inbox/`.
3. Run `npm run ingest:plates` — automatically crops to `1900×700` @ 30fps and builds seamless 30-second loops in `public/plates/<name>-loop30s.mp4`.

---

## 5. Architecture Map
- `src/core/CinemaPlateStage.tsx` — Reusable 2.5D camera dolly, candlelight flicker, WebGL2 god rays, dust motes, and center scrims.
- `src/layouts/PhotorealisticCinemaPlateLayout.tsx` — First-class deck layout registered in `LAYOUT_REGISTRY`.
- `src/samples/PhotorealisticSamples.tsx` — Flagship reference implementations (`P01`, `P02`, `P03`).
- `scripts/ingest-plates.mjs` — `ffmpeg` still (`2200×810`) and 30s Veo video loop (`1900×700`) processor.
- `scripts/generate-plate.mjs` — Dry-run-guarded Nano Banana API generator reading `.env.local`.
- `scripts/render-photo.mjs` — Renders `P01`–`P03` stills & CRF 18 MP4s to `out/photo-plates/`.
