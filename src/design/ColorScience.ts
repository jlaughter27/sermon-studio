/**
 * Perceptual Color Science Engine (OKLCH + APCA W3C 0.0.98G-4g Contrast Auto-Healer)
 *
 * Powers domain-agnostic brand palettes, tonal scales, duotone/tritone shader uniforms,
 * and automatic perceptual typography contrast healing across print, social, and LED walls.
 * Note: Never emits pure #ffffff foregrounds (caps max sRGB at warm/crisp <= #fcfaf7 for anti-halation compliance).
 */

export interface OklchColor {
  /** Perceptual Lightness in [0..1] */
  l: number;
  /** Perceptual Chroma in [0..0.37] */
  c: number;
  /** Hue angle in degrees [0..360) */
  h: number;
}

export type TonalStop = 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950;
export type OklchScale = Record<TonalStop, string>;

export type HarmonyMode =
  | "editorial-warm"
  | "swiss-stark"
  | "complementary"
  | "split-complementary"
  | "monochromatic";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgb01ToHex(r: number, g: number, b: number, preventPureWhite = true): string {
  let ri = Math.round(clamp(r, 0, 1) * 255);
  let gi = Math.round(clamp(g, 0, 1) * 255);
  let bi = Math.round(clamp(b, 0, 1) * 255);
  if (preventPureWhite && ri >= 254 && gi >= 254 && bi >= 254) {
    ri = 250;
    gi = 247;
    bi = 240;
  }
  return `#${[ri, gi, bi].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

const srgbToLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

const linearToSrgb = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

/** Björn Ottosson sRGB -> OKLCH conversion */
export function hexToOklch(hex: string): OklchColor {
  const [sr, sg, sb] = hexToRgb01(hex);
  const r = srgbToLinear(sr);
  const g = srgbToLinear(sg);
  const b = srgbToLinear(sb);

  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.hypot(a, bVal);
  const h = C < 1e-5 ? 0 : ((Math.atan2(bVal, a) * 180) / Math.PI + 360) % 360;
  return { l: clamp(L, 0, 1), c: C, h };
}

function oklchToLinearRgbRaw(l: number, c: number, hDeg: number): [number, number, number] {
  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const r = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  return [r, g, bl];
}

/**
 * Gamut-mapped OKLCH -> Hex converter.
 * Binary-searches Chroma downward if (L, C, h) falls outside sRGB so Hue and Lightness never distort!
 */
export function oklchToHex(color: OklchColor, preventPureWhite = true): string {
  const L = clamp(color.l, 0, 0.985);
  let lo = 0;
  let hi = Math.max(0, color.c);
  const inGamut = ([r, g, b]: [number, number, number]) =>
    r >= -0.0005 && r <= 1.0005 && g >= -0.0005 && g <= 1.0005 && b >= -0.0005 && b <= 1.0005;

  let rgb = oklchToLinearRgbRaw(L, hi, color.h);
  if (!inGamut(rgb)) {
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) * 0.5;
      const cand = oklchToLinearRgbRaw(L, mid, color.h);
      if (inGamut(cand)) lo = mid;
      else hi = mid;
    }
    rgb = oklchToLinearRgbRaw(L, lo, color.h);
  }

  return rgb01ToHex(
    linearToSrgb(clamp(rgb[0], 0, 1)),
    linearToSrgb(clamp(rgb[1], 0, 1)),
    linearToSrgb(clamp(rgb[2], 0, 1)),
    preventPureWhite
  );
}

/**
 * Generates an 11-stop perceptually uniform tonal ramp (`50..950`) from any seed hex.
 */
export function generateOklchScale(seedHex: string, chromaScale = 1): OklchScale {
  const base = hexToOklch(seedHex);
  const peakC = clamp(base.c * chromaScale, 0.004, 0.28);
  const stops: [TonalStop, number, number][] = [
    [50, 0.972, 0.12],
    [100, 0.935, 0.24],
    [200, 0.875, 0.44],
    [300, 0.795, 0.68],
    [400, 0.705, 0.88],
    [500, 0.615, 1.0],
    [600, 0.525, 0.96],
    [700, 0.435, 0.84],
    [800, 0.335, 0.66],
    [900, 0.235, 0.46],
    [950, 0.145, 0.3],
  ];

  const out = {} as OklchScale;
  for (const [stop, l, cFactor] of stops) {
    out[stop] = oklchToHex({ l, c: peakC * cFactor, h: base.h });
  }
  return out;
}

// ─── APCA (W3C Accessible Perceptual Contrast Algorithm 0.0.98G-4g) ──────────

function apcaScreenLuminance(hex: string): number {
  const [sr, sg, sb] = hexToRgb01(hex);
  const y =
    0.2126729 * Math.pow(sr, 2.4) +
    0.7151522 * Math.pow(sg, 2.4) +
    0.072175 * Math.pow(sb, 2.4);
  return y > 0.022 ? y : y + Math.pow(0.022 - y, 1.414);
}

/**
 * Returns signed APCA Lightness Contrast Lc in [-108..+106].
 *   Positive Lc = dark ink on light paper; Negative Lc = light ink on dark surface.
 *   Recommended minimums: |Lc| >= 75 (body copy), |Lc| >= 60 (subheads/UI), |Lc| >= 45 (giant poster display).
 */
export function computeApcaLc(textHex: string, bgHex: string): number {
  const yTxt = apcaScreenLuminance(textHex);
  const yBg = apcaScreenLuminance(bgHex);
  if (Math.abs(yBg - yTxt) < 0.0005) return 0;

  if (yBg > yTxt) {
    // Normal polarity (dark text on light background)
    const sapc = (Math.pow(yBg, 0.56) - Math.pow(yTxt, 0.57)) * 1.14;
    return sapc < 0.1 ? 0 : Number(((sapc - 0.027) * 100).toFixed(2));
  }
  // Reverse polarity (light text on dark background)
  const sapc = (Math.pow(yBg, 0.65) - Math.pow(yTxt, 0.62)) * 1.14;
  return sapc > -0.1 ? 0 : Number(((sapc + 0.027) * 100).toFixed(2));
}

/**
 * Autonomously heals foreground text Lightness in OKLCH space so |Lc| >= targetLc
 * against `bgHex`, preserving the designer's intended hue & chroma!
 */
export function ensureApcaContrast(
  textHex: string,
  bgHex: string,
  targetLc = 68
): { hex: string; lc: number; healed: boolean } {
  const initialLc = computeApcaLc(textHex, bgHex);
  if (Math.abs(initialLc) >= targetLc) {
    return { hex: textHex, lc: initialLc, healed: false };
  }

  const bgOklch = hexToOklch(bgHex);
  const txtOklch = hexToOklch(textHex);
  const goLighter = bgOklch.l < 0.54;

  let bestHex = textHex;
  let bestLc = initialLc;
  for (let step = 1; step <= 28; step++) {
    const delta = (step / 28) * (goLighter ? 1 - txtOklch.l : txtOklch.l);
    const nextL = clamp(txtOklch.l + (goLighter ? delta : -delta), 0.06, 0.975);
    const candHex = oklchToHex({
      l: nextL,
      c: txtOklch.c * (1 - (step / 28) * 0.45),
      h: txtOklch.h,
    });
    const lc = computeApcaLc(candHex, bgHex);
    if (Math.abs(lc) > Math.abs(bestLc)) {
      bestHex = candHex;
      bestLc = lc;
    }
    if (Math.abs(lc) >= targetLc) break;
  }

  return { hex: bestHex, lc: bestLc, healed: true };
}

export interface GeneratedDesignPalette {
  seedHex: string;
  harmony: HarmonyMode;
  brand: OklchScale;
  accent: OklchScale;
  neutral: OklchScale;
  light: {
    paper: string;
    surface: string;
    border: string;
    ink: string;
    inkMuted: string;
    accent: string;
  };
  dark: {
    paper: string;
    surface: string;
    border: string;
    ink: string;
    inkMuted: string;
    accent: string;
  };
}

export function buildDesignPalette(
  seedHex: string,
  harmony: HarmonyMode = "editorial-warm",
  explicitAccentHex?: string
): GeneratedDesignPalette {
  const seed = hexToOklch(seedHex);
  const hueShift =
    harmony === "complementary"
      ? 180
      : harmony === "split-complementary"
        ? 150
        : harmony === "swiss-stark"
          ? 25
          : harmony === "editorial-warm"
            ? 42
            : 0;

  const accentSeed =
    explicitAccentHex ??
    oklchToHex({
      l: clamp(seed.l + 0.1, 0.45, 0.78),
      c: clamp(Math.max(seed.c, 0.13), 0.08, 0.22),
      h: (seed.h + hueShift) % 360,
    });

  const neutralChroma = harmony === "swiss-stark" ? 0.005 : 0.014;
  const neutralSeed = oklchToHex({ l: 0.5, c: neutralChroma, h: seed.h });

  const brand = generateOklchScale(seedHex, 1);
  const accent = generateOklchScale(accentSeed, 1);
  const neutral = generateOklchScale(neutralSeed, 1);

  const lightPaper = neutral[50];
  const darkPaper = neutral[950];

  return {
    seedHex,
    harmony,
    brand,
    accent,
    neutral,
    light: {
      paper: lightPaper,
      surface: neutral[100],
      border: neutral[200],
      ink: ensureApcaContrast(neutral[950], lightPaper, 85).hex,
      inkMuted: ensureApcaContrast(neutral[700], lightPaper, 62).hex,
      accent: ensureApcaContrast(brand[600], lightPaper, 52).hex,
    },
    dark: {
      paper: darkPaper,
      surface: neutral[900],
      border: neutral[800],
      ink: ensureApcaContrast(neutral[50], darkPaper, 85).hex,
      inkMuted: ensureApcaContrast(neutral[300], darkPaper, 62).hex,
      accent: ensureApcaContrast(accent[300], darkPaper, 55).hex,
    },
  };
}
