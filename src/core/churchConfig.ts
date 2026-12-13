import rawConfig from "../../church.config.json";

export interface ScreenSpec {
  width: number;
  height: number;
  fps: number;
  safeHorizontalPct: number;
  safeVerticalPct: number;
  /** Physical width of the lit screen in feet (optional). With `farthestViewerFt` it sets minimum text sizes. */
  physicalWidthFt?: number;
  /** Distance from the screen to the back row in feet (optional). */
  farthestViewerFt?: number;
}

/** Smallest font size in px allowed for each text role on a given canvas. */
export interface TypeMinimums {
  scripture: number;
  statement: number;
  reference: number;
  kicker: number;
  title: number;
  /** How the numbers were derived, for reports. */
  basis: "explicit" | "viewing-distance" | "canvas-default" | "phone";
}

export interface NamedScreenTarget extends ScreenSpec {
  id: string;
  label: string;
}

export interface ChurchConfig {
  churchName: string;
  city: string;
  campusLabel: string;
  defaultTranslation: string;
  /** The church has read Crossway's note on AI and ESV text and chosen to go ahead; week:check stops repeating it. */
  esvAiAcknowledged?: boolean;
  qrUrl: string;
  screenPreset:
    | "ultrawide-1900x700"
    | "ultrawide-1536x512"
    | "hd-16x9"
    | "triplewide-3840x1080"
    | "standard-4x3"
    | "custom";
  screen: ScreenSpec;
  /** Optional additional screens (e.g., 1536×512 LED wall + 1920×1080 broadcast/worship) */
  extraScreens?: NamedScreenTarget[];
  studioMode: "sunday" | "creative" | "all";
  proPresenter: {
    defaultExportMode: "baked-h264" | "prores-4444-alpha";
    loopHoldSeconds: number;
    /** How the booth software plays each slide clip. */
    playbackBehavior?: "play-once-hold-last-frame" | "loop" | "intro-then-loop";
    useHoldLoops?: boolean;
  };
  /** Optional explicit minimum font sizes in px for the primary screen (override the derived ones). */
  typography?: Partial<Pick<TypeMinimums, "scripture" | "statement" | "reference" | "kicker" | "title">>;
  /** Which series kit and colourway automatic decks use. */
  series?: { kit?: string; variant?: string };
}

export const SCREEN_PRESETS: Record<
  Exclude<ChurchConfig["screenPreset"], "custom">,
  ScreenSpec & { label: string }
> = {
  "ultrawide-1900x700": {
    label: "Ultra-Wide LED Wall (1900×700 · 23%/10% safe wings)",
    width: 1900,
    height: 700,
    fps: 30,
    safeHorizontalPct: 0.23,
    safeVerticalPct: 0.1,
  },
  "ultrawide-1536x512": {
    label: "3:1 Ultra-Wide LED Wall (1536×512 · 22%/10% safe wings)",
    width: 1536,
    height: 512,
    fps: 30,
    safeHorizontalPct: 0.22,
    safeVerticalPct: 0.1,
  },
  "hd-16x9": {
    label: "Standard 16:9 HD Projector / LED (1920×1080 · 8% safe margin)",
    width: 1920,
    height: 1080,
    fps: 30,
    safeHorizontalPct: 0.08,
    safeVerticalPct: 0.08,
  },
  "triplewide-3840x1080": {
    label: "Triple-Wide Environmental Wall (3840×1080 · 28%/9% safe wings)",
    width: 3840,
    height: 1080,
    fps: 30,
    safeHorizontalPct: 0.28,
    safeVerticalPct: 0.09,
  },
  "standard-4x3": {
    label: "Classic 4:3 Sanctuary Screen (1440×1080 · 8% safe margin)",
    width: 1440,
    height: 1080,
    fps: 30,
    safeHorizontalPct: 0.08,
    safeVerticalPct: 0.08,
  },
};

export const CHURCH_CONFIG: ChurchConfig = rawConfig as ChurchConfig;

export function resolveScreenMargins(width: number, height: number): {
  safeHorizontalPct: number;
  safeVerticalPct: number;
} {
  const candidates: ScreenSpec[] = [
    CHURCH_CONFIG.screen,
    ...(CHURCH_CONFIG.extraScreens ?? []),
  ];
  const exact = candidates.find((s) => s.width === width && s.height === height);
  if (exact) {
    return {
      safeHorizontalPct: exact.safeHorizontalPct,
      safeVerticalPct: exact.safeVerticalPct,
    };
  }
  // Aspect-ratio aware fallback so 16:9, 4:3, 9:16, and 3:1 canvases never inherit mismatched margins
  if (width < height) {
    return { safeHorizontalPct: 0.07, safeVerticalPct: 0.08 };
  }
  const aspect = width / Math.max(1, height);
  if (aspect >= 3.2) {
    return { safeHorizontalPct: 0.28, safeVerticalPct: 0.09 };
  }
  if (aspect >= 2.2) {
    return { safeHorizontalPct: 0.22, safeVerticalPct: 0.1 };
  }
  return { safeHorizontalPct: 0.08, safeVerticalPct: 0.08 };
}

export function computeSafeBox(
  width: number,
  height: number,
  horizontalPct?: number,
  verticalPct?: number
) {
  const resolved = resolveScreenMargins(width, height);
  const hPct = horizontalPct ?? resolved.safeHorizontalPct;
  const vPct = verticalPct ?? resolved.safeVerticalPct;
  const left = Math.round(width * hPct);
  const right = left;
  const top = Math.round(height * vPct);
  const bottom = top;
  return {
    left,
    right,
    rightX: width - right,
    bottomY: height - bottom,
    width: width - left - right,
    top,
    bottom,
    height: height - top - bottom,
  };
}

/**
 * Minimum readable font sizes for a canvas.
 *
 *  1. Explicit `typography` values in church.config.json win (primary screen only).
 *  2. If the screen's physical width and the back-row distance are known, sizes follow the
 *     AVIXA display-size rule (text height = farthest viewer ÷ 200 for sustained reading,
 *     ÷ 360 for short labels), converted to pixels for this screen.
 *  3. Otherwise sensible defaults that scale with the safe-box height
 *     (44px scripture / 54px statements on a 1900×700 wall).
 */
export function resolveTypeMinimums(width: number, height: number): TypeMinimums {
  const safe = computeSafeBox(width, height);
  const scale = safe.height / 560;
  const defaults = {
    scripture: Math.round(44 * scale),
    statement: Math.round(54 * scale),
    reference: Math.round(22 * scale),
    kicker: Math.round(20 * scale),
    title: Math.round(96 * scale),
  };
  const screens: ScreenSpec[] = [CHURCH_CONFIG.screen, ...(CHURCH_CONFIG.extraScreens ?? [])];
  const screen = screens.find((s) => s.width === width && s.height === height);
  const isPrimary = screen === CHURCH_CONFIG.screen;

  // A portrait or square canvas that is not one of the church's screens is a phone image (social
  // posts, stories). It is read from a foot away, so its minimums follow the width, not a back row.
  if (!screen && height >= width * 0.95) {
    return {
      scripture: Math.round(width * 0.04),
      statement: Math.round(width * 0.05),
      reference: Math.round(width * 0.022),
      kicker: Math.round(width * 0.02),
      title: Math.round(width * 0.075),
      basis: "phone",
    };
  }

  let derived: Omit<TypeMinimums, "basis"> = defaults;
  let basis: TypeMinimums["basis"] = "canvas-default";
  if (screen?.physicalWidthFt && screen?.farthestViewerFt) {
    const pxPerInch = width / (screen.physicalWidthFt * 12);
    const CAP_TO_FONT = 1 / 0.68; // cap height is roughly 68% of the font size for text serifs
    const readingPx = ((screen.farthestViewerFt * 12) / 200) * pxPerInch * CAP_TO_FONT;
    const labelPx = ((screen.farthestViewerFt * 12) / 360) * pxPerInch * CAP_TO_FONT;
    // A very large wall makes small pixel sizes legible, but type that small still looks timid:
    // never go below 70% of the canvas default.
    const floor = (value: number, fallback: number) => Math.max(Math.round(value), Math.round(fallback * 0.7));
    derived = {
      scripture: floor(readingPx, defaults.scripture),
      statement: floor(readingPx * 1.2, defaults.statement),
      reference: floor(labelPx, defaults.reference),
      kicker: floor(labelPx, defaults.kicker),
      title: floor(readingPx * 2, defaults.title),
    };
    basis = "viewing-distance";
  }
  // Whole pixels only, so "is it at least the minimum?" has one answer everywhere.
  const explicit = Object.fromEntries(
    Object.entries(isPrimary ? CHURCH_CONFIG.typography ?? {} : {})
      .filter(([, value]) => Number.isFinite(Number(value)) && Number(value) > 0)
      .map(([key, value]) => [key, Math.round(Number(value))])
  );
  if (Object.keys(explicit).length > 0) basis = "explicit";
  return { ...derived, ...explicit, basis };
}
