# Samples

Rendered examples of what the studio makes. Nothing here is needed to run it.

## The automatic weekly slides (Paper & Ink kit)

Made from the sample message in `manuscripts/sample-psalm-23.md`, on a 1920 × 1080 screen, with no hand design at all. Anyone with a fresh copy can reproduce them with `npm run export:sunday`.

| File | What it shows |
|---|---|
| `kit-sample-message.jpg` | every slide of the sample message, in the forest look |
| `kit-four-looks.jpg` | the same four slides in forest, ember, midnight and plum |
| `kit-motion.gif` | how the title, statement, two-sided and list slides arrive |
| `clips/kit-1-title.mp4` … `kit-5-points.mp4` | the first five seconds of five slide types |
| `screen-test.jpg` | the test pattern used to set a church's safe area and smallest readable text |

Each clip plays once and holds its last picture, which is how most presentation programs are set. Scripture in the sample is the King James Version (public domain).

## A custom set (the main way to use the studio)

Scenes designed for one church's Advent message on a 1900 × 700 LED wall, using the same engine and motion library. Each slide is its own scene, and one idea (walls) runs through the whole message. How it was thought through: `docs/examples/ADVENT-PEACE-WALKTHROUGH.md`.

| File | What it shows |
|---|---|
| `custom-scenes-advent-peace.jpg` | twelve slides from the message |
| `custom-scene-walls.gif` | the closing slide: two walls part |
| `clips/custom-1-wall-breach.mp4` … `custom-4-walls-part.mp4` | the first six seconds of four scenes |

These scenes use that church's own paper photographs, which are not included in this folder (see `docs/GET-THE-EXTRAS.md`), so in a shared copy the paper shows as a flat colour. You can still open the whole set in the Studio: `npm run deck:select -- advent-week2-peace-walls`. The scripture on them is quoted from the NIV and ESV as preached.

## Showcase: 25 more ideas

Ten-second clips of other things the engine has made, for inspiration. Like the scenes above, each was designed for one moment on a 1900 × 700 LED wall. Use them for ideas to design something new for your own message, rather than as templates to fill in.

![All 25 showcase scenes](showcase-gallery.jpg)

| | Clip | What it shows |
|---|---|---|
| S01 | [Advent Hero Foil](showcase/s01-advent-hero-foil.mp4) | series title on textured paper, gold script accent, slow sparkle |
| S02 | [Advent Torn Contrast](showcase/s02-advent-torn-contrast.mp4) | two ideas on either side of a torn paper edge |
| S03 | [Advent Star Emblem](showcase/s03-advent-star-emblem.mp4) | a glowing star over one big idea and a question for the room |
| S04 | [Advent Scripture Spotlight](showcase/s04-advent-scripture-spotlight.mp4) | a passage on cream paper with the key words picked out in colour |
| S05 | [Advent Wreath Peace](showcase/s05-advent-wreath-peace.mp4) | candles light one by one for the week of Advent |
| S06 | [Advent Promise Bridge](showcase/s06-advent-promise-bridge.mp4) | an arc carries a promise across 400 silent years to its fulfilment |
| S07 | [Cinema Anamorphic Title](showcase/s07-cinema-anamorphic-title.mp4) | series title over moving video, with film light and floating dust |
| S08 | [Sacred Manuscript Drop Cap](showcase/s08-sacred-manuscript-dropcap.mp4) | a passage set like an illuminated page, with a drop capital |
| S09 | [Kinetic Big Stat](showcase/s09-kinetic-big-stat.mp4) | a large number counts up, with one short line beneath |
| S10 | [Glass Light Quote](showcase/s10-glass-light-quote.mp4) | a quotation on a frosted-glass card over a moving aurora |
| S11 | [Three Point Build](showcase/s11-three-point-build.mp4) | three points arrive as cards, one after another |
| S12 | [Woodcut Botanical Statement](showcase/s12-woodcut-botanical-statement.mp4) | a statement framed by engraved branches |
| S13 | [Editorial Photo Story](showcase/s13-editorial-photo-story.mp4) | a photo beside a testimony quote, laid out like a magazine |
| S14 | [Reflective Prayer Atmosphere](showcase/s14-reflective-prayer-atmosphere.mp4) | a quiet prompt for reflection over candle flame |
| S15 | [Modern QR Next Step](showcase/s15-modern-qr-next-step.mp4) | a response slide with a QR code in a scanning frame |
| S16 | [Water Caustics Baptism](showcase/s16-water-caustics-baptism.mp4) | light moving through water, for a baptism Sunday |
| S17 | [Cathedral Rose Stained Glass](showcase/s17-cathedral-rose-stainedglass.mp4) | rose windows turning, with a wash of coloured light |
| S18 | [Blueprint Chronicle Timeline](showcase/s18-blueprint-chronicle-timeline.mp4) | the Bible's storyline drawn as a blueprint timeline |
| S19 | [Greek Word Study Lexicon](showcase/s19-greek-word-study-lexicon.mp4) | a Greek word and its meanings, set like a lexicon entry |
| S20 | [Kintsugi Gold Veins](showcase/s20-kintsugi-gold-veins.mp4) | gold seams crack across the screen behind a promise of healing |
| S21 | [Celestial Astrolabe Psalms](showcase/s21-celestial-astrolabe-psalms.mp4) | constellations and orbits for a creation psalm |
| S22 | [Liquid Marble Sermon Series](showcase/s22-liquid-marble-sermonseries.mp4) | moving marble with gold veins, for a series title |
| S23 | [Split Paradox Kinetic](showcase/s23-split-paradox-kinetic.mp4) | two opposing statements divided by a diagonal |
| S24 | [Topographic Mountain Ascent](showcase/s24-topographic-mountain-ascent.mp4) | contour lines rising for a Psalm of Ascent |
| S25 | [Sunday Countdown Broadcast](showcase/s25-sunday-countdown-broadcast.mp4) | a countdown before the service, with sound-wave bars |

The code for each one is in `src/samples/` (`AdventSamples.tsx` for S01–S06, `StudioSamplesA.tsx` to `StudioSamplesD.tsx` for the rest). S01–S08 and S12–S14 use photos, video or paper textures that are not in this folder, so they will not look the same if you render them yourself. All 25 are in the Studio sidebar once the full library is switched on (`npm run studio:all`, then `npm run studio`; look in the "03-Advent-Reimagined" and "04-Multi-Series-Showcase" folders). `npm run studio:sunday` returns to the faster weekly view.
