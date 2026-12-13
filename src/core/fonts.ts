import { loadFont as loadGloock } from "@remotion/google-fonts/Gloock";
import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadCinzel } from "@remotion/google-fonts/Cinzel";
import { loadFont as loadJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadGentium } from "@remotion/google-fonts/GentiumPlus";

// Targeted weights & subsets only — fast studio boot, crisp rendering
const gloock = loadGloock("normal", { weights: ["400"], subsets: ["latin"] });
const cormorant = loadCormorant("normal", {
  weights: ["400", "500", "600"],
  subsets: ["latin"],
});
const cormorantItalic = loadCormorant("italic", {
  weights: ["400", "500", "600"],
  subsets: ["latin"],
});
const cinzel = loadCinzel("normal", {
  weights: ["400", "600", "700"],
  subsets: ["latin"],
});
const jakarta = loadJakarta("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});
const mono = loadMono("normal", {
  weights: ["500", "600"],
  subsets: ["latin"],
});
const gentium = loadGentium("normal", {
  weights: ["400", "700"],
  subsets: ["greek", "greek-ext", "latin"],
});

export const FONTS = {
  DISPLAY: gloock.fontFamily,
  EDITORIAL: cormorant.fontFamily,
  EDITORIAL_ITALIC: cormorantItalic.fontFamily,
  CINEMA: cinzel.fontFamily,
  SANS: jakarta.fontFamily,
  MONO: mono.fontFamily,
  GREEK: gentium.fontFamily,
} as const;
