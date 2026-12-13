/**
 * PAPER & INK — a shareable series kit.
 *
 * A complete set of reading-first slide types in an editorial paper-and-ink look:
 * coloured rag paper, cream sheets, a high-contrast display serif, an old-style text
 * serif, a monoline script for short accents, torn edges and a few gold sparkles.
 *
 * Why it exists
 *   - Automatic decks need slide types that take ANY text and stay on-brand.
 *   - Everything here is redistributable: the paper is drawn in code (no purchased
 *     textures) and the fonts are SIL Open Font License families, shipped as npm packages
 *     (`@fontsource/*`) and loaded from disk — the kit itself fetches nothing. (A render still
 *     needs internet today because older themes load Google Fonts when the bundle starts.)
 *   - Every size derives from the screen's safe box and the church's minimum text
 *     sizes, so the same kit works on an ultra-wide wall, a 16:9 projector or a 3:1 wall.
 *
 * Text rules (enforced by `FitBlock`): full text always shown, balanced wrapping,
 * largest size that fits, and a hard failure if it would drop below the minimum.
 *
 * Motion (see `src/core/motion.ts`): words are light and never overshoot; labels and
 * numerals snap; the big sheet is heavy, speed-limited and motion-blurred while fast;
 * carried things trail and settle (follow-through); a hanging mark swings like a pendulum
 * and dropped type lands with a small bounce. Everything readable is still within ~1.3s.
 * Ambient motion eases to rest before the last frame, so a held final frame never
 * looks frozen mid-move; in hold/loop mode it stays periodic instead.
 *
 * Slide types: kit-title · kit-statement · kit-scripture · kit-quote · kit-question
 *              kit-contrast · kit-points · kit-blank
 */
import React from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/fonts";
import displayLatin from "@fontsource/gloock/files/gloock-latin-400-normal.woff2";
import displayLatinExt from "@fontsource/gloock/files/gloock-latin-ext-400-normal.woff2";
import text600Latin from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2";
import text600LatinExt from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-ext-600-normal.woff2";
import text700Latin from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff2";
import text700LatinExt from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-ext-700-normal.woff2";
import textItalicLatin from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-italic.woff2";
import textItalicLatinExt from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-ext-600-italic.woff2";
import scriptLatin from "@fontsource/mrs-saint-delafield/files/mrs-saint-delafield-latin-400-normal.woff2";
import scriptLatinExt from "@fontsource/mrs-saint-delafield/files/mrs-saint-delafield-latin-ext-400-normal.woff2";
import { CHURCH_CONFIG, computeSafeBox, resolveTypeMinimums } from "../../core/churchConfig";
import { TAU, clamp01, pr } from "../../core/constants";
import { FitBlock, fitTextBlock } from "../../core/FitText";
import { dropAndBounce, drag, impulse, pendulum, useMotion, type Weight } from "../../core/motion";
import { MotionBlur } from "../../core/MotionBlur";
import type { SlideSpec } from "../../core/schema";

// ─── Fonts (all SIL OFL, loaded from the installed @fontsource packages — no network) ──────────
// Gloock (display), Cormorant Garamond (text) and Mrs Saint Delafield (script accent), under the
// kit's own family names so they can never be confused with a copy loaded elsewhere.
const DISPLAY = "PaperInk Display";
const BODY = "PaperInk Text";
const SCRIPT = "PaperInk Script";

const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

const KIT_FACES: { family: string; weight: string; style: "normal" | "italic"; latin: string; latinExt: string }[] = [
  { family: DISPLAY, weight: "400", style: "normal", latin: displayLatin, latinExt: displayLatinExt },
  { family: BODY, weight: "600", style: "normal", latin: text600Latin, latinExt: text600LatinExt },
  { family: BODY, weight: "700", style: "normal", latin: text700Latin, latinExt: text700LatinExt },
  { family: BODY, weight: "600", style: "italic", latin: textItalicLatin, latinExt: textItalicLatinExt },
  { family: SCRIPT, weight: "400", style: "normal", latin: scriptLatin, latinExt: scriptLatinExt },
];

let kitFonts: Promise<void> | null = null;
let kitFontsLoaded = false;

/** True when every kit face is registered with the page and has finished loading. */
const kitFacesPresent = (): string[] => {
  if (typeof document === "undefined" || !document.fonts) return [];
  const loaded = [...document.fonts].filter((face) => face.status === "loaded");
  const bare = (family: string) => family.replace(/^["']|["']$/g, "");
  return KIT_FACES.filter((want) => !loaded.some((face) => bare(face.family) === want.family && face.weight === want.weight && face.style === want.style)).map(
    (want) => `${want.family} ${want.style} ${want.weight}`
  );
};

/** Loads every face once per page. A failed attempt is forgotten, so the next mount tries again. */
const loadKitFonts = (): Promise<void> => {
  kitFonts ??= Promise.all(
    KIT_FACES.flatMap((face) => [
      loadFont({ family: face.family, url: face.latin, weight: face.weight, style: face.style, unicodeRange: LATIN, format: "woff2" }),
      loadFont({ family: face.family, url: face.latinExt, weight: face.weight, style: face.style, unicodeRange: LATIN_EXT, format: "woff2" }),
    ])
  )
    .then(() => (typeof document !== "undefined" && document.fonts ? document.fonts.ready : undefined))
    .then(() => {
      const missing = kitFacesPresent();
      if (missing.length > 0) throw new Error(`missing: ${missing.join("; ")}`);
      kitFontsLoaded = true;
    })
    .catch((err) => {
      kitFonts = null;
      throw err;
    });
  return kitFonts;
};

/**
 * Text is only measured once every face has really loaded. If one cannot be loaded the render
 * stops with a plain reason — it never carries on in a fallback typeface, which would change
 * every line break and size. Once loaded, later slides are ready on their first paint.
 */
const useKitFontsReady = (): boolean => {
  const [ready, setReady] = React.useState(kitFontsLoaded);
  React.useEffect(() => {
    if (kitFontsLoaded) {
      setReady(true);
      return undefined;
    }
    const handle = delayRender("Loading Paper & Ink kit fonts");
    let cancelled = false;
    loadKitFonts()
      .then(() => {
        if (!cancelled) setReady(true);
        continueRender(handle);
      })
      .catch((reason: unknown) =>
        cancelRender(
          new Error(
            `KIT TYPEFACES DID NOT LOAD (${String((reason as Error)?.message ?? reason)}). They ship with the studio in node_modules/@fontsource — run \`npm install\` and render again.`
          )
        )
      );
    return () => {
      cancelled = true;
    };
  }, []);
  return ready;
};

// ─── Colourways ──────────────────────────────────────────────────────────────
export type PaperInkVariant = "ember" | "midnight" | "forest" | "plum";

type Colourway = {
  paper: string;
  paperDeep: string;
  sheet: string;
  inkOnPaper: string;
  inkOnSheet: string;
  accentOnSheet: string;
  gold: string;
  goldDeep: string;
};

export const PAPER_INK_VARIANTS: Record<PaperInkVariant, Colourway> = {
  ember: { paper: "#d6451a", paperDeep: "#a93412", sheet: "#fbf6e3", inkOnPaper: "#fdf8e8", inkOnSheet: "#4f1706", accentOnSheet: "#bd3a0d", gold: "#ecd08a", goldDeep: "#b98d3e" },
  midnight: { paper: "#18274a", paperDeep: "#0d1730", sheet: "#f5f0e2", inkOnPaper: "#f7f2e4", inkOnSheet: "#14203c", accentOnSheet: "#93651b", gold: "#e6c680", goldDeep: "#a9823a" },
  forest: { paper: "#24472f", paperDeep: "#15301f", sheet: "#f6f1e1", inkOnPaper: "#f7f2e3", inkOnSheet: "#1b3524", accentOnSheet: "#8a5a1c", gold: "#e2c680", goldDeep: "#a8823c" },
  plum: { paper: "#56233f", paperDeep: "#3a162a", sheet: "#f7f0e4", inkOnPaper: "#f8f2e6", inkOnSheet: "#3d1830", accentOnSheet: "#9a4a2a", gold: "#e8c98a", goldDeep: "#b08a44" },
};

type Surface = "paper" | "sheet" | "deep";
/**
 * `tone: "primary"` (the schema default) means "this slide type's natural surface";
 * "light" forces the cream sheet and "dark" the deep paper.
 */
const surfaceOf = (slide: SlideSpec, natural: Surface): Surface =>
  slide.tone === "light" ? "sheet" : slide.tone === "dark" ? "deep" : natural;

const useKit = (slide: SlideSpec) => {
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const motion = useMotion();
  const { frame, hold } = motion;
  const variantName = ((slide as SlideSpec & { kitVariant?: string }).kitVariant ?? CHURCH_CONFIG.series?.variant ?? "ember") as PaperInkVariant;
  const c = PAPER_INK_VARIANTS[variantName] ?? PAPER_INK_VARIANTS.ember;
  const safe = React.useMemo(() => computeSafeBox(width, height), [width, height]);
  const mins = React.useMemo(() => resolveTypeMinimums(width, height), [width, height]);
  const unit = safe.height / 560; // 1.0 on a 1900×700 wall
  const pad = Math.round(24 * unit);
  const box = { left: safe.left + pad, top: safe.top + pad, width: safe.width - pad * 2, height: safe.height - pad * 2 };

  /** 0→1 arrival of a piece with weight (labels and cards overshoot a little). Always 1 in hold mode. */
  const arrive = (delayFrames = 0, weight: Weight = "card"): number => motion.move(weight, { delay: delayFrames }).p;
  /** 0→1 with no overshoot, for words and fades. `seconds` is the time to come to rest. */
  const settle = (delayFrames = 0, seconds = 0.5): number => motion.move("text", { delay: delayFrames, heaviness: seconds / 0.5 }).clamped;
  const t = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
  return { width, height, fps, frame, hold, c, safe, mins, unit, pad, box, arrive, settle, motion, rest: motion.rest, t, loopT: frame / durationInFrames };
};
type Kit = ReturnType<typeof useKit>;

// ─── Paper, drawn in code ────────────────────────────────────────────────────
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.25 0 0 0 0 0.16 0 0 0 0 0.08 0 0 0 0.22 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E")`;
const FIBRE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='700' height='500'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.012 0.42' numOctaves='2' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 0.96 0 0 0 0 0.9 0 0 0 0.11 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E")`;

const sparklePath = (r: number) =>
  `M0,${-r} L${r * 0.1},${-r * 0.1} L${r},0 L${r * 0.1},${r * 0.1} L0,${r} L${-r * 0.1},${r * 0.1} L${-r},0 L${-r * 0.1},${-r * 0.1} Z`;

/** Full-bleed paper surface with a few gold sparkles kept out of the reading area. */
const PaperSurface: React.FC<{ kit: Kit; surface: Surface; sparkles?: number; seed?: number; children?: React.ReactNode }> = ({ kit, surface, sparkles = 7, seed = 1, children }) => {
  const { c, width, height, safe, unit, rest, hold, loopT, t } = kit;
  const base = surface === "sheet" ? c.sheet : surface === "deep" ? c.paperDeep : c.paper;
  const onDark = surface !== "sheet";
  const phase = hold ? loopT : t;
  // A slow drift of the light across the paper keeps a held slide alive. It is periodic over the
  // clip (a loop joins cleanly) and, when the booth holds the last frame, eases back to rest.
  const driftX = (hold ? 1 : rest) * Math.sin(TAU * phase) * 5;
  const driftY = (hold ? 1 : rest) * Math.sin(TAU * 2 * phase) * 3;
  const marks = React.useMemo(() => {
    const out: { x: number; y: number; r: number; ph: number; sp: number }[] = [];
    let guard = 0;
    while (out.length < sparkles && guard++ < 400) {
      const x = pr(seed * 97 + guard * 3.1) * width;
      const y = pr(seed * 53 + guard * 7.7) * height;
      const inside = x > safe.left - 30 * unit && x < safe.rightX + 30 * unit && y > safe.top - 20 * unit && y < safe.bottomY + 20 * unit;
      if (inside) continue;
      out.push({ x, y, r: (8 + pr(guard * 1.7) * 16) * unit, ph: pr(guard * 2.3), sp: 1 + Math.floor(pr(guard * 5.1) * 3) });
    }
    return out;
  }, [sparkles, seed, width, height, safe, unit]);

  return (
    <AbsoluteFill style={{ background: base, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: onDark
            ? `radial-gradient(ellipse 70% 90% at ${(30 + driftX).toFixed(2)}% ${(20 + driftY).toFixed(2)}%, rgba(255,255,255,0.10), transparent 60%), radial-gradient(ellipse 80% 80% at ${(80 - driftX).toFixed(2)}% 90%, rgba(0,0,0,0.16), transparent 62%)`
            : `radial-gradient(ellipse 70% 90% at ${(25 + driftX).toFixed(2)}% ${(15 + driftY).toFixed(2)}%, rgba(255,255,255,0.55), transparent 60%), radial-gradient(ellipse 80% 80% at ${(85 - driftX).toFixed(2)}% 95%, rgba(120,70,20,0.10), transparent 62%)`,
        }}
      />
      <AbsoluteFill style={{ backgroundImage: FIBRE, backgroundSize: `${700 * unit}px ${500 * unit}px`, mixBlendMode: onDark ? "soft-light" : "multiply", opacity: onDark ? 0.9 : 0.5 }} />
      <AbsoluteFill style={{ backgroundImage: GRAIN, backgroundSize: `${320 * unit}px ${320 * unit}px`, mixBlendMode: "multiply", opacity: onDark ? 0.85 : 0.6 }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {marks.map((m, i) => {
          const tw = 0.5 + 0.5 * Math.sin(TAU * (phase * m.sp + m.ph));
          const opacity = 0.55 + (hold ? 0.4 : 0.4 * rest) * (tw - 0.5) * 2 * 0.5 + 0.2;
          return <path key={i} transform={`translate(${m.x} ${m.y})`} d={sparklePath(m.r)} fill={onDark ? c.gold : c.goldDeep} opacity={clamp01(opacity) * (onDark ? 1 : 0.8)} />;
        })}
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 78% 88% at 50% 50%, transparent 58%, rgba(30,12,2,${onDark ? 0.34 : 0.14}) 100%)` }} />
      {children}
    </AbsoluteFill>
  );
};

/** The reading area: the safe box minus padding, centred column. */
const Reading: React.FC<{ kit: Kit; children: React.ReactNode; gap?: number; style?: React.CSSProperties }> = ({ kit, children, gap = 18, style }) => (
  <div
    style={{
      position: "absolute",
      left: kit.box.left,
      top: kit.box.top,
      width: kit.box.width,
      height: kit.box.height,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      gap: gap * kit.unit,
      ...style,
    }}
  >
    {children}
  </div>
);

const rise = (p: number, em = 0.35): React.CSSProperties => ({ transform: `translateY(${(1 - p) * em}em)`, opacity: clamp01(p * 1.25) });

const CAPS_FONT = { fontFamily: BODY, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" as const };
const SCRIPT_FONT = { fontFamily: SCRIPT, fontWeight: 400 };

/**
 * Small roman caps line: references, attributions, kickers. Never script.
 * One line, measured: it shrinks towards `min` if it must, and the slide fails if it still cannot fit.
 */
const CapsLine: React.FC<{ kit: Kit; text: string; label: string; size: number; min: number; color: string; rules?: boolean; p?: number; maxWidth?: number }> = ({
  kit,
  text,
  label,
  size,
  min,
  color,
  rules = false,
  p = 1,
  maxWidth,
}) => {
  const ruleWidth = rules ? size * 2.2 : 0;
  const gap = size * 0.8;
  const available = (maxWidth ?? kit.box.width) - (rules ? 2 * (ruleWidth + gap) : 0);
  const rule = <span style={{ width: ruleWidth * clamp01(p), height: Math.max(2, size * 0.07), background: color, opacity: 0.6, flexShrink: 0 }} />;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap, opacity: clamp01(p) }}>
      {rules && rule}
      <FitBlock text={text} label={label} font={CAPS_FONT} maxWidth={available} maxHeight={size * 1.2} minSize={Math.min(min, size)} maxSize={size} maxLines={1} lineHeight={1.1} color={color} style={{ width: "auto" }} />
      {rules && rule}
    </div>
  );
};

/** Short handwritten accent — a few words. Measured: it shrinks a little, then the slide fails. */
const ScriptAccent: React.FC<{ kit: Kit; text: string; label: string; size: number; onDark: boolean; p?: number }> = ({ kit, text, label, size, onDark, p = 1 }) => (
  <FitBlock
    text={text}
    label={label}
    font={SCRIPT_FONT}
    maxWidth={kit.box.width - size * 0.6}
    maxHeight={size * 1.05}
    minSize={Math.round(size * 0.6)}
    maxSize={size}
    maxLines={1}
    lineHeight={1}
    style={{
      width: "auto",
      backgroundImage: onDark ? `linear-gradient(170deg, #fbeab5 0%, ${kit.c.gold} 45%, #f6e0a0 70%, ${kit.c.goldDeep} 100%)` : `linear-gradient(170deg, ${kit.c.accentOnSheet}, ${kit.c.inkOnSheet})`,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      padding: `${size * 0.12}px ${size * 0.2}px`,
      clipPath: `inset(-30% ${100 - clamp01(p) * 104}% -30% -6%)`,
    }}
  />
);

const inkFor = (surface: Surface, c: Colourway) => (surface === "sheet" ? c.inkOnSheet : c.inkOnPaper);

/**
 * A cut-paper label over emphasised words. The words are readable first; the label lands on
 * them a beat later, wiping in from the left (follow-through).
 *
 * It changes nothing about the line: no width, no height. The label may reach a little past
 * its words only into empty space (a word space or the end of the line) — never over a
 * neighbouring character such as a full stop or a quotation mark, which would hide it.
 */
const strip =
  (kit: Kit, surface: Surface, firstLineDelay: number, perLine: number) =>
  (text: string, key: number, lineIndex: number, edges: { before: string; after: string }) => {
    const landing = kit.motion.move("label", { delay: firstLineDelay + lineIndex * perLine + 9 }).clamped;
    const room = (neighbour: string) => (neighbour === "" || /\s/.test(neighbour) ? "-0.14em" : "0");
    const hidden = `${((1 - landing) * 100).toFixed(2)}%`;
    return (
      <span key={key} style={{ position: "relative", display: "inline-block", whiteSpace: "pre" }}>
        {text}
        <span
          aria-hidden
          style={{
            position: "absolute",
            left: room(edges.before),
            right: room(edges.after),
            top: "-0.02em",
            bottom: "-0.06em",
            background: surface === "sheet" ? kit.c.paper : kit.c.sheet,
            borderRadius: "0.05em",
            clipPath: `inset(0 ${hidden} 0 0)`,
          }}
        />
        <span aria-hidden style={{ position: "absolute", inset: 0, whiteSpace: "pre", color: surface === "sheet" ? kit.c.inkOnPaper : kit.c.inkOnSheet, clipPath: `inset(-0.2em ${hidden} -0.2em -0.2em)` }}>
          {text}
        </span>
      </span>
    );
  };

type KitSlide = React.FC<{ slide: SlideSpec }>;

// ─── kit-title ───────────────────────────────────────────────────────────────
export const KitTitle: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const surface = surfaceOf(slide, "paper");
  const ink = inkFor(surface, kit.c);
  const title = (slide.headline ?? "").replace(/\*/g, "").trim();
  const kickerSize = Math.max(kit.mins.kicker, 24 * kit.unit);
  const scriptSize = 128 * kit.unit;
  const reserved = (slide.kicker ? kickerSize * 2.2 : 0) + (slide.script ? scriptSize * 1.1 : 0);
  return (
    <PaperSurface kit={kit} surface={surface} sparkles={10} seed={3}>
      {ready && (
        <Reading kit={kit} gap={10}>
          {slide.kicker && <CapsLine kit={kit} text={slide.kicker} label={slide.id} size={kickerSize} min={kit.mins.kicker} color={ink} p={kit.settle(2, 0.5)} />}
          <FitBlock
            text={title}
            label={slide.id}
            font={{ fontFamily: DISPLAY, fontWeight: 400, textTransform: "uppercase", letterSpacing: "-0.01em" }}
            maxWidth={kit.box.width}
            maxHeight={kit.box.height - reserved}
            minSize={kit.mins.title}
            maxSize={250 * kit.unit}
            maxLines={2}
            lineHeight={0.98}
            color={ink}
            renderLine={(line, li) =>
              [...line].map((ch, i) => {
                // Each letter is a piece of type dropped into place: it falls under gravity,
                // lands with one small bounce, and its tilt dies away as it settles.
                const seed = li * 31 + i;
                const at = 5 + li * 5 + i * 1.6;
                const height = dropAndBounce(kit.motion.since(at), { fallSec: 0.24, restitution: 0.3, bounces: 1 });
                const lift = (pr(seed * 1.9) - 0.5) * 0.05;
                const scale = 0.975 + pr(seed * 2.7) * 0.05;
                const tilt = (pr(seed * 4.3) - 0.5) * 14 * height;
                return (
                  <span
                    key={i}
                    style={{ display: "inline-block", whiteSpace: "pre", transform: `translateY(${(lift - height * 0.55).toFixed(4)}em) rotate(${tilt.toFixed(2)}deg) scale(${scale.toFixed(4)})`, opacity: kit.settle(at, 0.16) }}
                  >
                    {ch}
                  </span>
                );
              })
            }
          />
          {slide.script && <ScriptAccent kit={kit} text={slide.script} label={slide.id} size={scriptSize} onDark={surface !== "sheet"} p={kit.settle(26, 0.8)} />}
        </Reading>
      )}
    </PaperSurface>
  );
};

// ─── kit-statement / kit-question ────────────────────────────────────────────
const StatementBody: React.FC<{ kit: Kit; slide: SlideSpec; surface: Surface; reserved?: number }> = ({ kit, slide, surface, reserved = 0 }) => (
  <FitBlock
    text={slide.body ?? slide.headline ?? ""}
    label={slide.id}
    font={{ fontFamily: DISPLAY, fontWeight: 400 }}
    maxWidth={kit.box.width}
    maxHeight={kit.box.height - reserved}
    minSize={kit.mins.statement}
    maxSize={104 * kit.unit}
    maxLines={5}
    lineHeight={1.16}
    color={inkFor(surface, kit.c)}
    renderEmphasis={strip(kit, surface, 8, 3)}
    lineStyle={(i) => rise(kit.settle(8 + i * 3, 0.55))}
  />
);

export const KitStatement: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const surface = surfaceOf(slide, "paper");
  const scriptSize = 96 * kit.unit;
  return (
    <PaperSurface kit={kit} surface={surface} seed={11}>
      {ready && (
        <Reading kit={kit} gap={6}>
          {slide.script && <ScriptAccent kit={kit} text={slide.script} label={slide.id} size={scriptSize} onDark={surface !== "sheet"} p={kit.settle(0, 0.7)} />}
          <StatementBody kit={kit} slide={slide} surface={surface} reserved={slide.script ? scriptSize * 1.15 : 0} />
        </Reading>
      )}
    </PaperSurface>
  );
};

export const KitQuestion: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const surface = surfaceOf(slide, "deep");
  const wing = kit.safe.left;
  const markSize = Math.min(kit.height * 0.9, wing * 1.5);
  // The mark hangs in the wing: released off-centre, it swings past its resting angle and
  // back, losing a little each time, like anything hung from a hook.
  const swing = pendulum(kit.motion.since(4), { fromDeg: -24, periodSec: 1.15, zeta: 0.2 }) * kit.rest;
  const seen = kit.settle(4, 0.3);
  return (
    <PaperSurface kit={kit} surface={surface} seed={17} sparkles={5}>
      {wing > 260 * kit.unit && (
        <div
          style={{
            position: "absolute",
            left: wing * 0.5 - markSize * 0.28,
            top: kit.height / 2 - markSize * 0.56,
            fontFamily: DISPLAY,
            fontSize: markSize,
            lineHeight: 1,
            color: "transparent",
            WebkitTextStroke: `${Math.max(2, 3 * kit.unit)}px ${surface === "sheet" ? kit.c.accentOnSheet : kit.c.gold}`,
            opacity: 0.5 * seen,
            transform: `rotate(${(-8 + swing).toFixed(3)}deg)`,
            transformOrigin: "50% 4%",
          }}
        >
          ?
        </div>
      )}
      {ready && (
        <Reading kit={kit}>
          <StatementBody kit={kit} slide={slide} surface={surface} />
        </Reading>
      )}
    </PaperSurface>
  );
};

// ─── kit-scripture ───────────────────────────────────────────────────────────
export const KitScripture: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const surface = surfaceOf(slide, "sheet");
  const ink = inkFor(surface, kit.c);
  const refSize = Math.max(kit.mins.reference, 28 * kit.unit);
  const refBlock = slide.reference ? refSize * 1.2 + 22 * kit.unit : 0;
  return (
    <PaperSurface kit={kit} surface={surface} seed={23} sparkles={5}>
      {ready && (
        <Reading kit={kit} gap={22}>
          <FitBlock
            text={slide.body ?? ""}
            label={slide.id}
            font={{ fontFamily: BODY, fontWeight: 600 }}
            maxWidth={kit.box.width}
            maxHeight={kit.box.height - refBlock}
            minSize={kit.mins.scripture}
            maxSize={72 * kit.unit}
            maxLines={7}
            lineHeight={1.24}
            color={ink}
            emphasisColor={surface === "sheet" ? kit.c.accentOnSheet : kit.c.gold}
            lineStyle={(i) => rise(kit.settle(6 + i * 2, 0.5), 0.22)}
          />
          {slide.reference && <CapsLine kit={kit} text={slide.reference} label={slide.id} size={refSize} min={kit.mins.reference} color={surface === "sheet" ? kit.c.accentOnSheet : kit.c.gold} rules p={kit.settle(20, 0.6)} />}
        </Reading>
      )}
    </PaperSurface>
  );
};

// ─── kit-quote ───────────────────────────────────────────────────────────────
export const KitQuote: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const surface = surfaceOf(slide, "sheet");
  const ink = inkFor(surface, kit.c);
  const refSize = Math.max(kit.mins.reference, 28 * kit.unit);
  const markSize = 150 * kit.unit;
  const refBlock = slide.author ? refSize * 1.2 + 22 * kit.unit : 0;
  return (
    <PaperSurface kit={kit} surface={surface} seed={29} sparkles={5}>
      {ready && (
        <Reading kit={kit} gap={18}>
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: markSize,
              lineHeight: 0.6,
              height: markSize * 0.42,
              color: surface === "sheet" ? kit.c.accentOnSheet : kit.c.gold,
              opacity: kit.settle(0, 0.18),
              transform: `translateY(${(-0.32 * dropAndBounce(kit.motion.since(0), { fallSec: 0.22, restitution: 0.32, bounces: 1 })).toFixed(4)}em)`,
            }}
          >
            “
          </div>
          <FitBlock
            text={slide.body ?? ""}
            label={slide.id}
            font={{ fontFamily: BODY, fontWeight: 600, fontStyle: "italic" }}
            maxWidth={kit.box.width}
            maxHeight={kit.box.height - refBlock - markSize * 0.42 - 36 * kit.unit}
            minSize={kit.mins.scripture}
            maxSize={78 * kit.unit}
            maxLines={6}
            lineHeight={1.2}
            color={ink}
            lineStyle={(i) => rise(kit.settle(8 + i * 3, 0.55), 0.22)}
          />
          {slide.author && <CapsLine kit={kit} text={slide.author} label={slide.id} size={refSize} min={kit.mins.reference} color={surface === "sheet" ? kit.c.accentOnSheet : kit.c.gold} rules p={kit.settle(24, 0.6)} />}
        </Reading>
      )}
    </PaperSurface>
  );
};

// ─── kit-contrast ────────────────────────────────────────────────────────────
const TITLE_FONT = { fontFamily: DISPLAY, fontWeight: 400, textTransform: "uppercase" as const };
const NOTE_FONT = { fontFamily: BODY, fontWeight: 600, fontStyle: "italic" as const };

/** Largest size at which EVERY text fits its box, so sibling titles share one size. */
const sharedSize = (texts: string[], opts: Omit<Parameters<typeof fitTextBlock>[0], "text">): number =>
  Math.min(opts.maxSize, ...texts.filter(Boolean).map((text) => fitTextBlock({ ...opts, text }).fontSize));

const SEAM_POINTS = 40;

/**
 * Where the sliding sheet is at this instant. The sheet is the heaviest thing in the kit: it
 * comes in from the right, limited to a speed the eye can follow across a wide wall. When it
 * lands, its torn edge shivers briefly (`shiver`).
 */
const useContrastSheet = (unit: number) => {
  const { width } = useVideoConfig();
  const motion = useMotion();
  const travel = width / 2 + 60 * unit;
  const slide = motion.move("sheet", { delay: 2, travelPx: travel });
  const sinceLanding = motion.since(2 + slide.settleFrames * 0.55);
  return {
    seamX: width / 2 + (1 - slide.p) * travel,
    speedPx: slide.speedPx,
    settleFrames: slide.settleFrames,
    sinceLanding,
    shiver: 1 + impulse(sinceLanding, { amplitude: 0.9, hz: 3.4, decayPerSec: 5 }),
  };
};

/**
 * The sheet itself. It reads the frame on its own, so `<MotionBlur>` can draw it at several
 * instants within one frame while it is moving fast.
 */
const ContrastSheet: React.FC<{ sheetColour: string; unit: number }> = ({ sheetColour, unit }) => {
  const { width, height } = useVideoConfig();
  const { seamX, shiver } = useContrastSheet(unit);
  const seam = React.useMemo(
    () => Array.from({ length: SEAM_POINTS }, (_, i) => [(pr(i * 7.3 + 5) - 0.5) * 22 * unit, (i / (SEAM_POINTS - 1)) * height] as [number, number]),
    [height, unit]
  );
  const points = seam.map(([dx, y]) => [seamX + dx * shiver, y] as [number, number]);
  const edge = points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" L");
  return (
    <AbsoluteFill>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="kit-seam-shadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx={-6 * unit} dy="0" stdDeviation={8 * unit} floodColor="#3a1200" floodOpacity="0.4" />
          </filter>
        </defs>
        <path d={`M${edge} L${width + 80},${height} L${width + 80},0 Z`} fill={sheetColour} filter="url(#kit-seam-shadow)" />
        <path d={`M${edge}`} stroke="#ffffff" strokeWidth={4 * unit} fill="none" opacity={0.85} />
      </svg>
      <AbsoluteFill
        style={{
          clipPath: `polygon(${points.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(", ")}, ${width + 80}px ${height}px, ${width + 80}px 0px)`,
          backgroundImage: GRAIN,
          backgroundSize: `${320 * unit}px ${320 * unit}px`,
          mixBlendMode: "multiply",
          opacity: 0.55,
        }}
      />
    </AbsoluteFill>
  );
};

export const KitContrast: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const { c, width, height, box, unit } = kit;
  const sheet = useContrastSheet(unit);
  // Follow-through: text riding on the sheet trails it slightly, and the title it lands against gives a little.
  const nudge = impulse(sheet.sinceLanding, { amplitude: 5 * unit, hz: 2.6, decayPerSec: 6 });
  const carried = drag(sheet.speedPx, 0.5, 28 * unit);
  const onSheetDelay = 2 + Math.round(sheet.settleFrames * 0.42);
  const halfW = box.width / 2 - 30 * unit;
  const noteMax = Math.max(kit.mins.reference * 1.5, 44 * unit);
  const leftTitle = (slide.leftTitle ?? "").replace(/\*/g, "");
  const rightTitle = (slide.rightTitle ?? "").replace(/\*/g, "");
  const leftNote = slide.leftScript ?? slide.leftBody ?? "";
  const rightNote = slide.rightScript ?? slide.rightBody ?? "";
  const hasNotes = Boolean(leftNote || rightNote);
  const noteH = hasNotes ? noteMax * 2.4 : 0;
  const titleBox = { font: TITLE_FONT, maxWidth: halfW, maxHeight: box.height - noteH - 14 * unit, minSize: kit.mins.statement, maxSize: 170 * unit, lineHeight: 1.02, maxLines: 3 };
  const noteBox = { font: NOTE_FONT, maxWidth: halfW, maxHeight: noteH, minSize: kit.mins.reference, maxSize: noteMax, lineHeight: 1.15, maxLines: 2 };
  const titleSize = ready ? sharedSize([leftTitle, rightTitle], titleBox) : titleBox.maxSize;
  const noteSize = ready && hasNotes ? sharedSize([leftNote, rightNote], noteBox) : noteBox.maxSize;

  const side = (title: string, note: string, surface: Surface, delay: number, left: number, offsetX: number) => (
    <div style={{ position: "absolute", left, top: box.top, width: halfW, height: box.height, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 * unit, transform: `translateX(${offsetX.toFixed(2)}px)` }}>
      <FitBlock text={title} label={slide.id} {...titleBox} maxSize={Math.max(titleSize, 1)} color={inkFor(surface, c)} lineStyle={(i) => rise(kit.arrive(delay + i * 4, "card"), 0.5)} />
      {hasNotes && (
        <div style={{ minHeight: noteSize * 1.15 }}>
          {note && <FitBlock text={note} label={slide.id} {...noteBox} maxSize={Math.max(noteSize, 1)} color={surface === "sheet" ? c.accentOnSheet : c.gold} lineStyle={() => rise(kit.settle(delay + 14, 0.6), 0.2)} />}
        </div>
      )}
    </div>
  );

  return (
    <PaperSurface kit={kit} surface="paper" seed={31} sparkles={4}>
      <MotionBlur speedPx={sheet.speedPx}>
        <ContrastSheet sheetColour={c.sheet} unit={unit} />
      </MotionBlur>
      {ready && (
        <>
          {side(leftTitle, leftNote, "paper", 5, box.left, -nudge)}
          {side(rightTitle, rightNote, "sheet", onSheetDelay, box.left + box.width - halfW, carried)}
        </>
      )}
    </PaperSurface>
  );
};

// ─── kit-points ──────────────────────────────────────────────────────────────
const MAX_POINTS = 4;

export const KitPoints: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  const ready = useKitFontsReady();
  const surface = surfaceOf(slide, "paper");
  const { c, box, unit } = kit;
  const ink = inkFor(surface, c);
  const accent = surface === "sheet" ? c.accentOnSheet : c.gold;
  const points = slide.points ?? [];
  if (points.length > MAX_POINTS) {
    throw new Error(`TOO MANY POINTS on "${slide.id}": a points slide shows up to ${MAX_POINTS}, this one has ${points.length}. Split the list across two slides.`);
  }
  const count = Math.max(1, points.length);
  const kickerSize = Math.max(kit.mins.kicker, 24 * unit);
  const head = slide.kicker ? kickerSize * 2.6 : 0;
  const rowGap = 18 * unit;
  const rowH = (box.height - head - rowGap * (count - 1)) / count;
  const numW = Math.min(rowH * 0.9, 120 * unit);
  const textW = box.width - numW - 28 * unit;
  const bodies = points.map((pt) => (pt.body && pt.body.trim() !== pt.title.trim() ? pt.body : ""));
  const hasBodies = bodies.some(Boolean);
  const titleBox = { font: TITLE_FONT, maxWidth: textW, maxHeight: rowH * (hasBodies ? 0.56 : 0.92), minSize: Math.round(kit.mins.statement * 0.85), maxSize: 110 * unit, lineHeight: 1.02, maxLines: hasBodies ? 1 : 2 };
  const bodyBox = { font: { fontFamily: BODY, fontWeight: 600 }, maxWidth: textW, maxHeight: rowH * 0.4, minSize: Math.round(kit.mins.scripture * 0.8), maxSize: 52 * unit, lineHeight: 1.12, maxLines: 2 };
  const titleSize = ready ? sharedSize(points.map((pt) => pt.title), titleBox) : titleBox.maxSize;
  const bodySize = ready && hasBodies ? sharedSize(bodies, bodyBox) : bodyBox.maxSize;
  return (
    <PaperSurface kit={kit} surface={surface} seed={37} sparkles={5}>
      {ready && (
        <Reading kit={kit} gap={0} style={{ alignItems: "stretch", textAlign: "left" }}>
          {slide.kicker && (
            <div style={{ height: head, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
              <CapsLine kit={kit} text={slide.kicker} label={slide.id} size={kickerSize} min={kit.mins.kicker} color={ink} rules p={kit.settle(0, 0.5)} />
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: rowGap }}>
            {points.map((pt, i) => {
              const p = kit.arrive(8 + i * 9, "card");
              // The numeral is stamped on a beat after its row lands: it comes down large and
              // recoils slightly past its size before resting.
              const stamp = kit.motion.move("label", { delay: 8 + i * 9 + 5 });
              return (
                <div key={i} style={{ height: rowH, display: "flex", alignItems: "center", gap: 28 * unit, transform: `translateX(${(1 - p) * 40 * unit}px)`, opacity: clamp01(p * 1.4) }}>
                  <div style={{ width: numW, textAlign: "center", fontFamily: DISPLAY, fontSize: Math.min(rowH * 0.78, 132 * unit), lineHeight: 1, color: accent, opacity: stamp.clamped, transform: `scale(${(1.55 - 0.55 * stamp.p).toFixed(4)})` }}>
                    {pt.num ?? String(i + 1)}
                  </div>
                  <div style={{ width: textW, display: "flex", flexDirection: "column", gap: 4 * unit }}>
                    <FitBlock text={pt.title} label={slide.id} {...titleBox} maxSize={Math.max(titleSize, 1)} align="left" color={ink} />
                    {bodies[i] && <FitBlock text={bodies[i]} label={slide.id} {...bodyBox} maxSize={Math.max(bodySize, 1)} align="left" color={ink} />}
                  </div>
                </div>
              );
            })}
          </div>
        </Reading>
      )}
    </PaperSurface>
  );
};

// ─── kit-blank ───────────────────────────────────────────────────────────────
export const KitBlank: KitSlide = ({ slide }) => {
  const kit = useKit(slide);
  return <PaperSurface kit={kit} surface={surfaceOf(slide, "paper")} sparkles={12} seed={41} />;
};

export const PAPER_INK_LAYOUTS = {
  title: KitTitle,
  statement: KitStatement,
  scripture: KitScripture,
  quote: KitQuote,
  question: KitQuestion,
  contrast: KitContrast,
  points: KitPoints,
  blank: KitBlank,
} as const;
