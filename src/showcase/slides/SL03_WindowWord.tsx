import React from "react";
import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import { z } from "zod";
import { fitTextBlock, FitBlock, type FitFont } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { MotionBlur } from "../../core/MotionBlur";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins, window01, WARM_WHITE, WARM_WHITE_DIM } from "./shared";

/**
 * SL-03 · Big statement — "Window word".
 * One word is cut through a dark wall like a window with warm light behind it. It lands huge,
 * then steps back into its place as the sentence completes around it, and the light it lets in
 * falls across the floor below it.
 */
export const SL03Schema = z.object({
  statement: z.string().default("Grace is not earned."),
  lead: z.string().default("It is"),
  windowWord: z.string().default("given"),
});
type Props = z.infer<typeof SL03Schema>;

const WORD_FONT: FitFont = { fontFamily: FONTS.SANS, fontWeight: 800, textTransform: "uppercase", letterSpacing: "-0.015em" };
const WALL = staticFile("textures/cc0/concrete-smooth.jpg");
const LIGHT_TEX = staticFile("textures/cc0/plaster-light.jpg");
const WORD_LINE = 0.92;

/** What is seen through the letters: a dawn sky, a low sun and its rays, turning slowly until they rest. */
const windowFill = (sunX: number, rayTurn: number, drift: number): React.CSSProperties => ({
  backgroundImage: [
    "linear-gradient(180deg, rgba(30,14,8,0.6) 0%, rgba(30,14,8,0) 16%)", // the wall's thickness shading the top of each opening
    `repeating-conic-gradient(from ${rayTurn}deg at ${sunX}% 86%, rgba(255,246,220,0.28) 0deg 3deg, rgba(255,246,220,0) 3deg 11deg)`,
    `radial-gradient(circle at ${sunX}% 86%, #fffef6 0%, #fff1c8 9%, rgba(255,214,140,0.9) 20%, rgba(255,190,110,0) 46%)`,
    `url(${LIGHT_TEX})`,
    "linear-gradient(180deg, #7ea6d2 0%, #b9c8d8 30%, #f0cfa2 58%, #ffb066 80%, #f08a46 100%)",
  ].join(", "),
  backgroundSize: `100% 100%, 100% 100%, 100% 100%, 1100px auto, 100% 100%`,
  backgroundPosition: `0 0, 0 0, 0 0, ${drift}px 30%, 0 0`,
  backgroundBlendMode: "normal, screen, screen, soft-light, normal",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
});

/** The window word lands after the setup: one move, from slightly large and already lit to its place. */
const WORD_AT = 30; // frames: after "Grace is not earned." and "It is"
const useWindowMotion = (wordWidth: number) => {
  const m = useMotion();
  const land = m.move("card", { delay: WORD_AT, travelPx: wordWidth * 0.15 });
  const scale = 1.15 - 0.15 * land.p;
  return { m, land, settle: land, scale, speedPx: land.speedPx };
};

const WindowWordLayer: React.FC<{ word: string; size: number; wordWidth: number; finalCenterY: number }> = ({ word, size, wordWidth, finalCenterY }) => {
  const { width } = useVideoConfig();
  const { m, land, scale } = useWindowMotion(wordWidth);
  const sec = m.frame / m.fps;
  const settleIn = window01(sec, 0, 3);
  const sunX = 34 + 18 * settleIn;
  const rayTurn = -8 + 8 * settleIn;
  const drift = -260 * (1 - settleIn);
  const appear = window01(m.frame, WORD_AT, WORD_AT + 8); // lit from its first frame, up in about a quarter second
  const glow = appear * (0.6 + 0.4 * land.clamped);
  const common: React.CSSProperties = { position: "absolute", left: 0, width, top: finalCenterY - (size * WORD_LINE) / 2, height: size * WORD_LINE, textAlign: "center", whiteSpace: "nowrap", fontFamily: WORD_FONT.fontFamily, fontWeight: WORD_FONT.fontWeight, letterSpacing: WORD_FONT.letterSpacing, textTransform: "uppercase", fontSize: size, lineHeight: WORD_LINE };
  const transform = `scale(${scale})`;
  return (
    <>
      {/* light spilling out of the openings */}
      <div style={{ ...common, transform, opacity: appear, color: "transparent", textShadow: `0 0 34px rgba(255,186,110,${0.45 * glow}), 0 0 120px rgba(255,140,70,${0.3 * glow})` }}>{word}</div>
      <div style={{ ...common, transform, ...windowFill(sunX, rayTurn, drift), opacity: appear }}>{word}</div>
    </>
  );
};

/** The window's light falling on the floor below the word: one soft pool and a few soft shafts. */
const FloorLight: React.FC<{ p: number; topY: number; wordWidth: number }> = ({ p, topY, wordWidth }) => {
  const { width, height } = useVideoConfig();
  const n = 5;
  const below = height - topY;
  return (
    <AbsoluteFill style={{ opacity: p }}>
      <div
        style={{
          position: "absolute",
          left: width / 2 - wordWidth * 1.1,
          width: wordWidth * 2.2,
          top: topY - 6,
          height: below + 20,
          background: `radial-gradient(ellipse 50% 100% at 50% 0%, rgba(255,186,110,0.26) 0%, rgba(255,160,90,0.10) 45%, rgba(255,160,90,0) 75%)`,
          WebkitMaskImage: "linear-gradient(180deg, transparent 0px, #000 34px)",
          maskImage: "linear-gradient(180deg, transparent 0px, #000 34px)",
        }}
      />
      {Array.from({ length: n }, (_, i) => {
        const u = i / (n - 1) - 0.5;
        const x0 = width / 2 + u * wordWidth * 0.8;
        const skew = Math.atan2(u * wordWidth * 1.2, below) * (180 / Math.PI);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x0 - 46,
              width: 92,
              top: topY - 4,
              height: below + 20,
              transformOrigin: "50% 0%",
              transform: `skewX(${skew}deg)`,
              background: "linear-gradient(90deg, rgba(255,200,130,0) 0%, rgba(255,206,140,0.16) 50%, rgba(255,200,130,0) 100%)",
              WebkitMaskImage: "linear-gradient(180deg, #000 0%, transparent 100%)",
              maskImage: "linear-gradient(180deg, #000 0%, transparent 100%)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const StatementWords: React.FC<{ text: string; startFrame: number; size: number; font: FitFont; color: string }> = ({ text, startFrame, size, font, color }) => {
  const m = useMotion();
  return (
    <div style={{ fontFamily: font.fontFamily, fontWeight: font.fontWeight, fontStyle: font.fontStyle, fontSize: size, lineHeight: 1.15, color, whiteSpace: "nowrap", textAlign: "center" }}>
      {text.split(" ").map((w, i) => {
        const mv = m.move("text", { delay: startFrame + i * 3 });
        return (
          <span key={i} style={{ display: "inline-block", opacity: mv.clamped, transform: `translateY(${(1 - mv.p) * 18}px)`, marginRight: "0.26em" }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

export const SL03_WindowWord: React.FC<Props> = (props) => {
  const { statement, lead, windowWord } = SL03Schema.parse(props);
  const box = useSafeBox();
  const mins = useTypeMins();
  const word = windowWord.toUpperCase();

  const stmtFont: FitFont = { fontFamily: FONTS.EDITORIAL, fontWeight: 500 };
  const leadFont: FitFont = { fontFamily: FONTS.EDITORIAL_ITALIC, fontWeight: 500, fontStyle: "italic" };
  const stmt = React.useMemo(() => fitTextBlock({ text: statement, font: stmtFont, maxWidth: box.width, maxHeight: 100, minSize: mins.statement, maxSize: 84, lineHeight: 1.15, maxLines: 1 }), [statement, box.width, mins.statement]);
  const leadMax = Math.max(mins.statement, Math.round(stmt.fontSize * 0.85));
  const leadFit = React.useMemo(() => fitTextBlock({ text: lead, font: leadFont, maxWidth: box.width, maxHeight: leadMax * 1.2, minSize: mins.statement, maxSize: leadMax, lineHeight: 1.15, maxLines: 1 }), [lead, box.width, mins.statement, leadMax]);
  const wordFit = React.useMemo(() => fitTextBlock({ text: word, font: WORD_FONT, maxWidth: box.width * 0.96, maxHeight: box.height * 0.5, minSize: mins.title, maxSize: 280, lineHeight: WORD_LINE, maxLines: 1 }), [word, box.width, box.height, mins.title]);

  const size = wordFit.fontSize;
  const gap1 = 6;
  const gap2 = 2;
  const stackH = stmt.height + gap1 + leadFit.height + gap2 + size * WORD_LINE;
  const top = box.top + (box.height - stackH) / 2;
  const leadTop = top + stmt.height + gap1;
  const wordCenterY = leadTop + leadFit.height + gap2 + (size * WORD_LINE) / 2;
  const wordWidth = size * 0.68 * word.length;
  const { speedPx, settle } = useWindowMotion(wordWidth);
  const floor = settle.clamped;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0908" }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(rgba(12,10,9,0.84), rgba(12,10,9,0.93)), url(${WALL})`, backgroundSize: "cover" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 50% 60% at 50% ${(wordCenterY / 700) * 100}%, rgba(190,100,40,${0.22 * settle.clamped + 0.1}) 0%, rgba(0,0,0,0) 70%)` }} />
      <FloorLight p={floor} topY={wordCenterY + (size * WORD_LINE) / 2 - 8} wordWidth={wordWidth} />
      {/* Hidden measuring copies keep the fit checks honest (they throw if the words cannot fit). */}
      <div style={{ position: "absolute", visibility: "hidden" }}>
        <FitBlock text={statement} label="SL-03 statement" font={stmtFont} maxWidth={box.width} maxHeight={100} minSize={mins.statement} maxSize={84} lineHeight={1.15} maxLines={1} />
        <FitBlock text={lead} label="SL-03 lead" font={leadFont} maxWidth={box.width} maxHeight={leadMax * 1.2} minSize={mins.statement} maxSize={leadMax} lineHeight={1.15} maxLines={1} />
        <FitBlock text={word} label="SL-03 window word" font={WORD_FONT} maxWidth={box.width * 0.96} maxHeight={box.height * 0.5} minSize={mins.title} maxSize={280} lineHeight={WORD_LINE} maxLines={1} />
      </div>
      <div style={{ position: "absolute", left: box.left, width: box.width, top }}>
        <StatementWords text={statement} startFrame={3} size={stmt.fontSize} font={stmtFont} color={WARM_WHITE} />
      </div>
      <div style={{ position: "absolute", left: box.left, width: box.width, top: leadTop }}>
        <StatementWords text={lead} startFrame={19} size={leadFit.fontSize} font={leadFont} color={WARM_WHITE_DIM} />
      </div>
      <MotionBlur speedPx={speedPx}>
        <WindowWordLayer word={word} size={size} wordWidth={wordWidth} finalCenterY={wordCenterY} />
      </MotionBlur>
    </AbsoluteFill>
  );
};
