/**
 * The extras: every file a fresh copy of the studio does not include, what it is, which scenes use
 * it, and how to get or make it. `npm run extras:check` and `npm run extras:place` read this list;
 * `docs/GET-THE-EXTRAS.md` is the step-by-step guide for an assistant.
 *
 * Paths are relative to public/. Nothing here is needed for new custom sets or the plain kit.
 */

const FONTSHARE = (slug) => ({
  type: "fontshare",
  download: `https://api.fontshare.com/v2/fonts/download/${slug}`,
  page: `https://www.fontshare.com/fonts/${slug}`,
});
// When checked in December 2026 these two families' direct download returned a ~100-byte file,
// so the guide sends people to the family page's Download button instead.
const PAGE_ONLY = new Set(["clash-display", "cabinet-grotesk"]);
const font = (family, slug, file) => ({
  group: "fonts",
  path: `fonts/${file}`,
  what: `${family} variable font (${/Italic/.test(file) ? "italic" : "upright"}), .woff2`,
  usedBy: "showcase scenes and motifs that use the foundry typefaces (src/library/tokens/foundryFonts.ts); without it they fall back to a similar typeface",
  get: { ...FONTSHARE(slug), family, ...(PAGE_ONLY.has(slug) ? { download: FONTSHARE(slug).page, viaPage: true } : {}) },
});

export const EXTRAS = [
  // ── Typefaces from Fontshare (free for commercial use; each person downloads their own copy) ──
  font("Boska", "boska", "Boska-Variable.woff2"),
  font("Boska", "boska", "Boska-VariableItalic.woff2"),
  font("Zodiak", "zodiak", "Zodiak-Variable.woff2"),
  font("Zodiak", "zodiak", "Zodiak-VariableItalic.woff2"),
  font("Satoshi", "satoshi", "Satoshi-Variable.woff2"),
  font("Satoshi", "satoshi", "Satoshi-VariableItalic.woff2"),
  font("Switzer", "switzer", "Switzer-Variable.woff2"),
  font("Switzer", "switzer", "Switzer-VariableItalic.woff2"),
  font("Erode", "erode", "Erode-Variable.woff2"),
  font("Erode", "erode", "Erode-VariableItalic.woff2"),
  font("Gambetta", "gambetta", "Gambetta-Variable.woff2"),
  font("Gambetta", "gambetta", "Gambetta-VariableItalic.woff2"),
  font("Clash Display", "clash-display", "ClashDisplay-Variable.woff2"),
  font("Cabinet Grotesk", "cabinet-grotesk", "CabinetGrotesk-Variable.woff2"),

  // ── Textures ──
  {
    group: "textures",
    path: "textures/gold-foil.jpg",
    what: "crinkled gold leaf foil, filling the frame, 1344×756 or larger",
    usedBy: "gold foil lettering (MetallicFoilText in src/core/Materials.tsx), anthology map scenes",
    get: { type: "find-or-make", search: ["gold foil texture", "gold leaf texture"], notes: "Free stock (Pexels, Unsplash) or a photo of real gold leaf. Even light, no hard shadows." },
  },
  {
    group: "textures",
    path: "textures/silver-foil.jpg",
    what: "crinkled silver leaf foil, filling the frame, 1344×756 or larger",
    usedBy: "silver foil lettering (MetallicFoilText), anthology map scenes",
    get: { type: "find-or-make", search: ["silver foil texture", "silver leaf texture"] },
  },
  {
    group: "textures",
    path: "textures/copper-foil.jpg",
    what: "hammered copper leaf, warm rose-orange metal, filling the frame, 1344×756 or larger",
    usedBy: "copper foil lettering (MetallicFoilText), anthology map scenes",
    get: { type: "find-or-make", search: ["copper foil texture", "hammered copper texture"] },
  },
  {
    group: "textures",
    path: "textures/botanical-wings.jpg",
    what: "cream paper with engraved olive and wheat branches in both side wings and an empty centre, 1344×756 or wider",
    usedBy: "S12 Woodcut Botanical Statement, the botanical-woodcut theme",
    get: {
      type: "find-or-make",
      search: ["vintage botanical engraving olive branch", "wheat engraving illustration"],
      notes: "Compose public-domain engravings (Old Book Illustrations, Biodiversity Heritage Library, Wikimedia Commons) at the left and right edges of a cream paper texture, leaving the centre empty.",
    },
  },

  // ── Photos and video ──
  {
    group: "media",
    path: "media/advent-cream.jpg",
    what: "warm cream paper with faint fibres, evenly lit, 1440×1080 or larger",
    usedBy: "Advent samples S01–S06, S08, S12 and the paper overlay (src/core/AdventBackdrop.tsx, Materials.tsx)",
    get: { type: "find-or-make", search: ["cream paper texture", "off white paper texture"], notes: "The original was that church's own paper photograph. Scan or photograph real paper, or use free stock." },
  },
  {
    group: "media",
    path: "media/advent-orange.jpg",
    what: "burnt-orange paper (around #d9461a) with faint fibres, evenly lit, 1440×1080 or larger",
    usedBy: "Advent samples S01–S06 (src/core/AdventBackdrop.tsx)",
    get: { type: "find-or-make", search: ["orange paper texture", "kraft paper orange texture"], notes: "Or tint a neutral paper texture to burnt orange." },
  },
  {
    group: "media",
    path: "media/hand-light.jpg",
    what: "photo: a hand holding a glowing white woven ball lamp, warm bokeh behind, 2400×1600 or larger, landscape",
    usedBy: "S13 Editorial Photo Story, the documentary photo story layout",
    get: { type: "find-or-make", search: ["hand holding light", "hand holding glowing lamp"], notes: "Any warm, hopeful photo of hands and light works. Avoid recognisable faces unless you have permission." },
  },
  {
    group: "media",
    path: "media/pexels-flame.mp4",
    what: "video: flames on a pure black background, 1920×1080, 10–20 s",
    usedBy: "S14 Reflective Prayer Atmosphere, the scripture-and-story layouts (blended with 'screen', so the black must be true black)",
    get: { type: "find-or-make", search: ["fire on black background", "flame black background"], source: "https://www.pexels.com/search/videos/fire%20black%20background/" },
  },
  {
    group: "media",
    path: "media/cleft-of-rock.mp4",
    what: "video: a slow push through a narrow red sandstone slot canyon toward light, 1280×720 or larger, about 8 s",
    usedBy: "S07 Cinema Anamorphic Title, the cinema-hebrews theme",
    get: { type: "find-or-make", search: ["slot canyon", "antelope canyon"], source: "https://www.pexels.com/search/videos/slot%20canyon/", notes: "The original was AI-generated. Stock footage works; so does a video model the pastor already pays for (ask first)." },
  },
  {
    group: "media",
    path: "media/pexels-parchment.jpg",
    what: "deep blue paper texture, 1733×1300 or larger",
    usedBy: "not used by any scene at the moment (optional)",
    get: { type: "find-or-make", search: ["blue paper texture"] },
  },
  {
    group: "media",
    path: "media/sinai.mp4",
    what: "video: a rugged red granite mountain range in daylight, slow, 1920×1080, about 30 s",
    usedBy: "not used by any scene at the moment (optional)",
    get: { type: "find-or-make", search: ["mount sinai", "desert mountains aerial"] },
  },
  {
    group: "media",
    path: "media/storm-sinai.mp4",
    what: "video: a storm over a dark mountain peak, rain and lightning, 1280×720 or larger, about 8 s",
    usedBy: "not used by any scene at the moment (optional)",
    get: { type: "find-or-make", search: ["mountain storm lightning"] },
  },
  {
    group: "media",
    path: "media/wr-ruins.jpg",
    what: "wide image: classical temple ruins framing a blue sky with clouds, 3840×2160",
    usedBy: "not used by any scene at the moment (optional)",
    get: { type: "find-or-make", search: ["greek temple ruins blue sky"] },
  },

  // ── Photographic plates (2.5D depth backgrounds) ──
  {
    group: "plates",
    path: "plates/bethlehem-lantern.jpg",
    what: "wide still: a brass lantern with a candle on a stone ledge at night, distant town lights, a stone arch at the right; dark, empty centre for text; about 2204×812",
    usedBy: "P01 and the photorealistic cinema plate layout, the poster and mockup designs, the cinemagraph loop",
    get: { type: "plate", search: ["lantern night stone", "candle lantern night"], notes: "Put any wide still in public/plates/inbox/ and run `npm run ingest:plates` (crops it to the screen) and `npm run ingest:depth` (makes the .depth.png)." },
  },
  {
    group: "plates",
    path: "plates/cave-dawn.jpg",
    what: "wide still: dark rock walls in both wings framing a warm sunrise sky; empty bright centre; about 2204×812",
    usedBy: "P02 and the photorealistic samples",
    get: { type: "plate", search: ["cave entrance sunrise", "rock cave opening light"] },
  },
  {
    group: "plates",
    path: "plates/scholar-desk.jpg",
    what: "wide still, top-down: an old wooden desk with scrolls, an olive sprig, brass instruments and a quill in the wings, blank parchment in the centre; about 2204×812",
    usedBy: "P03, the carousel panorama design",
    get: { type: "plate", search: ["old desk parchment quill top view", "vintage writing desk flat lay"] },
  },
  {
    group: "plates",
    path: "plates/bethlehem-lantern.depth.png",
    what: "depth map for bethlehem-lantern.jpg",
    usedBy: "2.5D parallax (DepthPlateStage)",
    get: { type: "generated", command: "npm run ingest:depth" },
  },
  {
    group: "plates",
    path: "plates/cave-dawn.depth.png",
    what: "depth map for cave-dawn.jpg",
    usedBy: "2.5D parallax (DepthPlateStage)",
    get: { type: "generated", command: "npm run ingest:depth" },
  },
  {
    group: "plates",
    path: "plates/scholar-desk.depth.png",
    what: "depth map for scholar-desk.jpg",
    usedBy: "2.5D parallax (DepthPlateStage)",
    get: { type: "generated", command: "npm run ingest:depth" },
  },
];

/** The original church's own series artwork (public/local/). It cannot be downloaded; make your own. */
export const OWN_ARTWORK_NOTE =
  "These are the original church's own series artwork (paper photographs, series key art, a music score, a character rig). They cannot be downloaded. To use the scenes that look for them, put your own artwork at the same path (keep it in public/local/, which is never committed), or change the path in the scene. Without them the Advent scenes show flat paper colours.";

/** Every distinct Fontshare family, with the files expected from it. */
export const FONT_FAMILIES = Object.values(
  EXTRAS.filter((e) => e.group === "fonts").reduce((acc, e) => {
    const key = e.get.family;
    acc[key] ??= { family: key, download: e.get.download, page: e.get.page, viaPage: Boolean(e.get.viaPage), files: [] };
    acc[key].files.push(e.path.split("/").pop());
    return acc;
  }, {})
);
