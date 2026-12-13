/**
 * Sermon Studio — Blender 5.3+ Cycles / Metal GPU Asset, Style, Texture & Palette Catalog.
 *
 * Bridges Remotion TypeScript compositions (`<BlenderPlateStage>`, `<DepthPlateStage>`,
 * `<ThreeSceneStage>`) with the headless Blender Python pipeline (`blender/sermon_blender_lib.py`
 * and `scripts/blender-*.mjs`).
 */

export type BlenderPaletteId =
  | "advent-hope"
  | "royal-advent"
  | "jerusalem-dawn"
  | "kintsugi-peace"
  | "stained-cathedral"
  | "illuminated-codex"
  | "lent-ash-and-ember"
  | "easter-glory";

export interface BlenderPaletteSpec {
  id: BlenderPaletteId;
  name: string;
  /** Primary surface / mid-ground architectural or paper tone */
  primary: string;
  /** Secondary light / parchment / relief tone */
  secondary: string;
  /** Deep shadow / alcove / ink tone */
  shadow: string;
  /** Metallic foil / key highlight accent */
  metallic: string;
  /** Warm rim / volumetric god-ray / candle emission tint */
  emission: string;
  /** Depth-fog RGB tuple in [0..1] for WebGL2 `<BlenderPlateStage>` / `<DepthPlateStage>` */
  fogRgb: [number, number, number];
  /** Readable foreground ink color inside `<SafeBox>` (never pure `#fff`) */
  safeInk: string;
  /** Readable muted kicker/reference color inside `<SafeBox>` */
  safeAccent: string;
}

export const BLENDER_PALETTES: Record<BlenderPaletteId, BlenderPaletteSpec> = {
  "advent-hope": {
    id: "advent-hope",
    name: "Advent Hope — Burnt-Orange Rag, Warm Cream & 24k Gold",
    primary: "#d9461a",
    secondary: "#fbf7e2",
    shadow: "#4a1204",
    metallic: "#e7c77c",
    emission: "#f6e2a8",
    fogRgb: [0.85, 0.28, 0.10],
    safeInk: "#fbf7e2",
    safeAccent: "#f6e2a8",
  },
  "royal-advent": {
    id: "royal-advent",
    name: "Royal Advent — Liturgical Indigo, Sanctuary Violet & Candle Gold",
    primary: "#181e42",
    secondary: "#3b2866",
    shadow: "#080a18",
    metallic: "#eab965",
    emission: "#fae3a8",
    fogRgb: [0.11, 0.13, 0.28],
    safeInk: "#f6efe0",
    safeAccent: "#eab965",
  },
  "jerusalem-dawn": {
    id: "jerusalem-dawn",
    name: "Jerusalem Dawn — Chiseled Limestone, Olive & Sunrise Amber",
    primary: "#c9b699",
    secondary: "#efe5d4",
    shadow: "#241b13",
    metallic: "#e2aa56",
    emission: "#f7dfc0",
    fogRgb: [0.22, 0.16, 0.11],
    safeInk: "#fbf7e2",
    safeAccent: "#f2cb82",
  },
  "kintsugi-peace": {
    id: "kintsugi-peace",
    name: "Kintsugi Peace — Fractured Alabaster, Terracotta & Molten Gold",
    primary: "#e8dfd0",
    secondary: "#9e3b1c",
    shadow: "#221a15",
    metallic: "#eebc58",
    emission: "#fae3a6",
    fogRgb: [0.20, 0.14, 0.11],
    safeInk: "#fbf7e2",
    safeAccent: "#f6d98e",
  },
  "stained-cathedral": {
    id: "stained-cathedral",
    name: "Stained Cathedral — Leaded Obsidian, Ruby, Sapphire & Sunbeam",
    primary: "#171a24",
    secondary: "#9e2622",
    shadow: "#090b10",
    metallic: "#e3a444",
    emission: "#f5dc9c",
    fogRgb: [0.14, 0.12, 0.18],
    safeInk: "#faf4e8",
    safeAccent: "#f2ce86",
  },
  "illuminated-codex": {
    id: "illuminated-codex",
    name: "Illuminated Codex — Monastic Vellum, Lapis & Burnished Gold Leaf",
    primary: "#ede2cb",
    secondary: "#1e3d78",
    shadow: "#211912",
    metallic: "#d8a244",
    emission: "#f7e2aa",
    fogRgb: [0.18, 0.14, 0.10],
    safeInk: "#fbf7e2",
    safeAccent: "#ecc372",
  },
  "lent-ash-and-ember": {
    id: "lent-ash-and-ember",
    name: "Lent Ash & Ember — Charred Basalt, Sackcloth & Smoldering Cinder",
    primary: "#23201e",
    secondary: "#b8a894",
    shadow: "#0c0b0a",
    metallic: "#d4622a",
    emission: "#f0a868",
    fogRgb: [0.13, 0.10, 0.09],
    safeInk: "#f4ede2",
    safeAccent: "#f0a868",
  },
  "easter-glory": {
    id: "easter-glory",
    name: "Easter Glory — Resurrection Alabaster, Living Gold & Dawn Mist",
    primary: "#f4eee0",
    secondary: "#9ec0d8",
    shadow: "#2d2720",
    metallic: "#ecc060",
    emission: "#fae8b4",
    fogRgb: [0.28, 0.23, 0.16],
    safeInk: "#fbf7e2",
    safeAccent: "#fae29c",
  },
};

export type BlenderTextureId =
  | "rag-parchment"
  | "hammered-gold-leaf"
  | "jerusalem-limestone"
  | "kintsugi-alabaster"
  | "carved-olive-wood"
  | "stained-cathedral-glass";

export interface BlenderPbrTextureSet {
  id: BlenderTextureId;
  title: string;
  description: string;
  /** 4D-torus seamless tileable Albedo map in `public/` */
  albedo: string;
  /** Tangent-space OpenGL Normal map (`R=X, G=Y, B=Z`) in `public/` */
  normal: string;
  /** Linear PBR Roughness map (`0=mirror, 1=matte`) in `public/` */
  roughness: string;
  defaultPalette: BlenderPaletteId;
}

export const BLENDER_TEXTURES: Record<BlenderTextureId, BlenderPbrTextureSet> = {
  "rag-parchment": {
    id: "rag-parchment",
    title: "Hand-Pressed Deckle Cotton Rag",
    description: "4D-seamless organic cotton fibers, deckle pulp dimples, and warm matte rag micro-relief.",
    albedo: "blender/textures/rag-parchment.albedo.png",
    normal: "blender/textures/rag-parchment.normal.png",
    roughness: "blender/textures/rag-parchment.roughness.png",
    defaultPalette: "advent-hope",
  },
  "hammered-gold-leaf": {
    id: "hammered-gold-leaf",
    title: "Artisanal 24k Hammered Gold Leaf",
    description: "Beaten metallic foil with Voronoi hammer facets, micro-crinkles, and anisotropic sheen.",
    albedo: "blender/textures/hammered-gold-leaf.albedo.png",
    normal: "blender/textures/hammered-gold-leaf.normal.png",
    roughness: "blender/textures/hammered-gold-leaf.roughness.png",
    defaultPalette: "advent-hope",
  },
  "jerusalem-limestone": {
    id: "jerusalem-limestone",
    title: "Chiseled Jerusalem Sanctuary Limestone",
    description: "Warm sedimentary stone strata with mason chisel marks and natural quarry pitting.",
    albedo: "blender/textures/jerusalem-limestone.albedo.png",
    normal: "blender/textures/jerusalem-limestone.normal.png",
    roughness: "blender/textures/jerusalem-limestone.roughness.png",
    defaultPalette: "jerusalem-dawn",
  },
  "kintsugi-alabaster": {
    id: "kintsugi-alabaster",
    title: "Fractured Alabaster with Molten Kintsugi Gold",
    description: "Smooth veined alabaster stone crossed by raised metallic-gold reconciliation seams.",
    albedo: "blender/textures/kintsugi-alabaster.albedo.png",
    normal: "blender/textures/kintsugi-alabaster.normal.png",
    roughness: "blender/textures/kintsugi-alabaster.roughness.png",
    defaultPalette: "kintsugi-peace",
  },
  "carved-olive-wood": {
    id: "carved-olive-wood",
    title: "Hand-Carved Mediterranean Olive Wood",
    description: "Swirling olive-tree heartwood grain with traditional woodcut gouge relief.",
    albedo: "blender/textures/carved-olive-wood.albedo.png",
    normal: "blender/textures/carved-olive-wood.normal.png",
    roughness: "blender/textures/carved-olive-wood.roughness.png",
    defaultPalette: "jerusalem-dawn",
  },
  "stained-cathedral-glass": {
    id: "stained-cathedral-glass",
    title: "Leaded Stained-Glass Cathedral Mosaic",
    description: "Jewel-toned rippled cathedral glass cells separated by raised dark lead-came ribs.",
    albedo: "blender/textures/stained-cathedral-glass.albedo.png",
    normal: "blender/textures/stained-cathedral-glass.normal.png",
    roughness: "blender/textures/stained-cathedral-glass.roughness.png",
    defaultPalette: "stained-cathedral",
  },
};

export type BlenderStyleId =
  | "vellum-scroll-wings"
  | "kintsugi-parted-wall"
  | "sacred-bas-relief"
  | "cathedral-stained-caustics"
  | "monolith-gold-ribbons"
  | "olive-woodcut-lanterns";

export interface BlenderStyleSpec {
  id: BlenderStyleId;
  title: string;
  summary: string;
  defaultPalette: BlenderPaletteId;
  recommendedEffects: string[];
}

export const BLENDER_STYLES: Record<BlenderStyleId, BlenderStyleSpec> = {
  "vellum-scroll-wings": {
    id: "vellum-scroll-wings",
    title: "3D Unfurling Rag-Paper Scrolls & Astrolabe Brass",
    summary:
      "Layered path-traced curled cotton-rag sheets and floating 24k brass astrolabe rings in the left/right wings with subsurface warmth and a calm Burnt-Orange center sanctuary.",
    defaultPalette: "advent-hope",
    recommendedEffects: ["subsurface-rag", "grazing-gold-specular", "depth-bokeh"],
  },
  "kintsugi-parted-wall": {
    id: "kintsugi-parted-wall",
    title: "Parted Stone Dividing Wall & Molten Gold Kintsugi",
    summary:
      "Chiseled masonry blocks parted outward into the wings with glowing 3D golden kintsugi filaments bridging the breach while leaving the center SafeBox open.",
    defaultPalette: "advent-hope",
    recommendedEffects: ["true-z-parallax", "normal-relighting", "gold-emission-bloom"],
  },
  "sacred-bas-relief": {
    id: "sacred-bas-relief",
    title: "Chiseled Sanctuary Colonnade & Gold-Leaf Bas-Relief",
    summary:
      "Classical fluted stone columns, recessed relief arches, and beaten gold-leaf medallions framing the outer 24% wings under warm 70mm cinema depth-of-field.",
    defaultPalette: "jerusalem-dawn",
    recommendedEffects: ["cycles-gi", "vogel-rack-focus", "volumetric-haze"],
  },
  "cathedral-stained-caustics": {
    id: "cathedral-stained-caustics",
    title: "Refractive Stained-Glass Lancets & Caustic Light Pools",
    summary:
      "Jewel-toned glass lancet windows in the wings transmitting dispersed colored light and Tyndall beams across dark sanctuary stone.",
    defaultPalette: "stained-cathedral",
    recommendedEffects: ["glass-dispersion", "caustic-pools", "god-rays"],
  },
  "monolith-gold-ribbons": {
    id: "monolith-gold-ribbons",
    title: "Sculptural 3D Gold & Terracotta Flowing Ribbons",
    summary:
      "Sweeping 3D beveled metallic-gold and matte rag ribbons curving smoothly around the SafeBox perimeter with warm floating bokeh embers.",
    defaultPalette: "advent-hope",
    recommendedEffects: ["anisotropic-gold", "normal-specular-sweep", "ember-bokeh"],
  },
  "olive-woodcut-lanterns": {
    id: "olive-woodcut-lanterns",
    title: "Carved Olive-Wood Relief & Beeswax Candlelight",
    summary:
      "Hand-carved olive-wood wing panels warmed by subsurface beeswax candles and forged brass lanterns.",
    defaultPalette: "illuminated-codex",
    recommendedEffects: ["beeswax-sss", "candlelight-flicker", "woodcut-normal-relief"],
  },
};

export interface BlenderPlateEntry {
  id: string;
  style: BlenderStyleId;
  palette: BlenderPaletteId;
  title: string;
  plate: string;
  depthMap: string;
  normalMap: string;
  glbModel?: string;
}

export const BLENDER_STARTER_PLATES: readonly BlenderPlateEntry[] = [
  {
    id: "BL-01-Advent-Vellum-Scroll-Astrolabe",
    style: "vellum-scroll-wings",
    palette: "advent-hope",
    title: "Advent Hope — 3D Curled Rag Scrolls & Brass Astrolabe Wings",
    plate: "blender/plates/advent-vellum-scrolls.png",
    depthMap: "blender/plates/advent-vellum-scrolls.depth.png",
    normalMap: "blender/plates/advent-vellum-scrolls.normal.png",
    glbModel: "blender/models/sacred-astrolabe-emblem.glb",
  },
  {
    id: "BL-02-Advent-Kintsugi-Parted-Walls",
    style: "kintsugi-parted-wall",
    palette: "advent-hope",
    title: "Advent Peace — Parted 3D Masonry Walls & Molten Gold Kintsugi",
    plate: "blender/plates/advent-kintsugi-walls.png",
    depthMap: "blender/plates/advent-kintsugi-walls.depth.png",
    normalMap: "blender/plates/advent-kintsugi-walls.normal.png",
  },
  {
    id: "BL-03-Advent-Sculpted-Gold-Ribbons",
    style: "monolith-gold-ribbons",
    palette: "advent-hope",
    title: "Advent Joy — Path-Traced 3D Gold Foil & Terracotta Ribbons",
    plate: "blender/plates/advent-gold-ribbons.png",
    depthMap: "blender/plates/advent-gold-ribbons.depth.png",
    normalMap: "blender/plates/advent-gold-ribbons.normal.png",
  },
  {
    id: "BL-04-Jerusalem-Limestone-Bas-Relief",
    style: "sacred-bas-relief",
    palette: "jerusalem-dawn",
    title: "Jerusalem Dawn — Chiseled Limestone Colonnade & Gold Medallions",
    plate: "blender/plates/jerusalem-bas-relief.png",
    depthMap: "blender/plates/jerusalem-bas-relief.depth.png",
    normalMap: "blender/plates/jerusalem-bas-relief.normal.png",
  },
  {
    id: "BL-05-Cathedral-Stained-Glass-Caustics",
    style: "cathedral-stained-caustics",
    palette: "stained-cathedral",
    title: "Stained Cathedral — Refractive Glass Lancets & Caustic Light",
    plate: "blender/plates/cathedral-stained-caustics.png",
    depthMap: "blender/plates/cathedral-stained-caustics.depth.png",
    normalMap: "blender/plates/cathedral-stained-caustics.normal.png",
  },
  {
    id: "BL-06-Olive-Woodcut-Beeswax-Sanctuary",
    style: "olive-woodcut-lanterns",
    palette: "illuminated-codex",
    title: "Illuminated Sanctuary — Carved Olive Wood & Subsurface Beeswax Candles",
    plate: "blender/plates/olive-woodcut-lanterns.png",
    depthMap: "blender/plates/olive-woodcut-lanterns.depth.png",
    normalMap: "blender/plates/olive-woodcut-lanterns.normal.png",
  },
];
