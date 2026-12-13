import { useSyncExternalStore } from "react";
import { loadFont as loadLocalFont } from "@remotion/fonts";
import { continueRender, delayRender, staticFile } from "remotion";
import { staticFileListed } from "../../core/staticFiles";
import { loadVariableFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadVariableFont as loadNewsreader } from "@remotion/google-fonts/Newsreader";
import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadVariableFont as loadRobotoFlex } from "@remotion/google-fonts/RobotoFlex";
import { loadVariableFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import { loadFont as loadGentiumPlus } from "@remotion/google-fonts/GentiumPlus";
import { loadFont as loadFrankRuhlLibre } from "@remotion/google-fonts/FrankRuhlLibre";

export interface LocalFontSpec {
  family: string;
  file: string;
  weight: string;
  style?: "normal" | "italic";
  unicodeRange?: string;
}

const LOCAL_FOUNDRY_FONTS: LocalFontSpec[] = [
  { family: "BoskaVar", file: "fonts/Boska-Variable.woff2", weight: "200 900", style: "normal" },
  { family: "BoskaVar", file: "fonts/Boska-VariableItalic.woff2", weight: "200 900", style: "italic" },
  { family: "ZodiakVar", file: "fonts/Zodiak-Variable.woff2", weight: "100 900", style: "normal" },
  { family: "ZodiakVar", file: "fonts/Zodiak-VariableItalic.woff2", weight: "100 900", style: "italic" },
  { family: "SatoshiVar", file: "fonts/Satoshi-Variable.woff2", weight: "300 900", style: "normal" },
  { family: "SatoshiVar", file: "fonts/Satoshi-VariableItalic.woff2", weight: "300 900", style: "italic" },
  { family: "SwitzerVar", file: "fonts/Switzer-Variable.woff2", weight: "100 900", style: "normal" },
  { family: "SwitzerVar", file: "fonts/Switzer-VariableItalic.woff2", weight: "100 900", style: "italic" },
  { family: "ErodeVar", file: "fonts/Erode-Variable.woff2", weight: "300 700", style: "normal" },
  { family: "ErodeVar", file: "fonts/Erode-VariableItalic.woff2", weight: "300 700", style: "italic" },
  { family: "GambettaVar", file: "fonts/Gambetta-Variable.woff2", weight: "300 700", style: "normal" },
  { family: "GambettaVar", file: "fonts/Gambetta-VariableItalic.woff2", weight: "300 700", style: "italic" },
  { family: "ClashDisplayVar", file: "fonts/ClashDisplay-Variable.woff2", weight: "200 700", style: "normal" },
  { family: "CabinetGroteskVar", file: "fonts/CabinetGrotesk-Variable.woff2", weight: "100 900", style: "normal" },
];

let localLoaded = false;
let fontsReady = typeof window === "undefined";
const listeners = new Set<() => void>();

export function useFoundryFontsReady(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => fontsReady,
    () => false
  );
}

/**
 * Loads all 14 local Fontshare upright + true-italic variable `.woff2` fonts via
 * `@remotion/fonts`, guarded by `delayRender()`/`continueRender()` and `useFoundryFontsReady()`
 * so `fitText` never measures unloaded fallback metrics.
 */
export function ensureFoundryFonts(extra: LocalFontSpec[] = []): void {
  if (typeof window === "undefined") return;
  if (localLoaded && extra.length === 0) return;
  const batch = localLoaded ? extra : [...LOCAL_FOUNDRY_FONTS, ...extra];
  localLoaded = true;
  fontsReady = false;

  const handle = delayRender("Loading local Fontshare variable foundry fonts");
  const missing: string[] = [];
  Promise.all([
    ...batch.map(async (f) => {
      const url = staticFile(f.file);
      // These typefaces may not be passed on, so a shared copy of the studio does not have them.
      // `loadFont` cancels the whole render when a file is absent; skip it and let the stack fall back.
      const listed = staticFileListed(f.file);
      if (listed === false || (listed === null && !(await fontFileExists(url)))) {
        missing.push(f.file);
        return;
      }
      await loadLocalFont({
        family: f.family,
        url,
        weight: f.weight,
        style: f.style ?? "normal",
        format: "woff2",
        unicodeRange: f.unicodeRange,
      });
    }),
    typeof document !== "undefined" && document.fonts ? document.fonts.ready : Promise.resolve(),
  ])
    .catch((err) => {
      console.error("Failed loading foundry font:", err);
    })
    .finally(() => {
      if (missing.length > 0) {
        // Informational on purpose: the render scripts collect this and say it once (scripts/lib/browser-log.mjs).
        console.info(
          `${missing.length} licensed typeface file(s) are not in public/fonts/, so scenes that ask for them use a fallback typeface. See docs/ASSETS-NOT-INCLUDED.md.`
        );
      }
      fontsReady = true;
      listeners.forEach((cb) => cb());
      continueRender(handle);
    });
}

/** Fallback when Remotion's file list is unavailable: true when the file is really being served. */
async function fontFileExists(url: string): Promise<boolean> {
  try {
    const response = await fetch(url);
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

// True variable Google Fonts (`loadVariableFont` preserves GRAD, SOFT, WONK, opsz & continuous wght!)
const fraunces = loadFraunces("normal", { subsets: ["latin"] });
const newsreader = loadNewsreader("normal", { subsets: ["latin"] });
const newsreaderItalic = loadNewsreader("italic", { subsets: ["latin"] });
const instrumentSerif = loadInstrumentSerif("normal", { weights: ["400"], subsets: ["latin"] });
const robotoFlex = loadRobotoFlex("oblique 0deg 10deg", { subsets: ["latin"] });
const geistMono = loadGeistMono("normal", { subsets: ["latin"] });

// Biblical Original Languages: Polytonic Greek (`greek` + `greek-ext`) & Hebrew (`hebrew`)
const gentiumGreek = loadGentiumPlus("normal", {
  weights: ["400", "700"],
  subsets: ["greek", "greek-ext", "latin"],
});
const frankRuhlHebrew = loadFrankRuhlLibre("normal", {
  weights: ["400", "500", "700"],
  subsets: ["hebrew", "latin"],
});

ensureFoundryFonts();

export const FOUNDRY_FONTS = {
  // Fontshare local variable families (upright + true italic!)
  BOSKA: "BoskaVar, Georgia, serif",
  ZODIAK: "ZodiakVar, Georgia, serif",
  CLASH: "ClashDisplayVar, sans-serif",
  SATOSHI: "SatoshiVar, sans-serif",
  SWITZER: "SwitzerVar, sans-serif",
  ERODE: "ErodeVar, Georgia, serif",
  GAMBETTA: "GambettaVar, Georgia, serif",
  CABINET: "CabinetGroteskVar, sans-serif",
  // Google Variable & Editorial
  FRAUNCES: fraunces.fontFamily,
  NEWSREADER: newsreader.fontFamily,
  NEWSREADER_ITALIC: newsreaderItalic.fontFamily,
  INSTRUMENT_SERIF: instrumentSerif.fontFamily,
  ROBOTO_FLEX: robotoFlex.fontFamily,
  GEIST_MONO: geistMono.fontFamily,
  // Biblical Original Languages
  GREEK: gentiumGreek.fontFamily,
  HEBREW: frankRuhlHebrew.fontFamily,
} as const;
