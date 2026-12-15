import React from "react";
import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import { z } from "zod";
import { moveAt } from "../../core/motionMath";
import { FitBlock, fitTextBlock, type FitFont } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { impulse, useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins, WARM_WHITE, WARM_WHITE_DIM } from "./shared";

/**
 * SL-04 · Three points — "Hinged triptych".
 * A closed altarpiece stands on a stone ledge between two candles. Its left wing swings open on
 * its hinge and lands (the rest of the piece gives a little), then the right wing; each point is
 * written onto its panel as the panel is revealed, in reading order.
 */
const PointSchema = z.object({ word: z.string(), line: z.string() });
export const SL04Schema = z.object({
  points: z
    .array(PointSchema)
    .length(3)
    .default([
      { word: "Remember", line: "His mercy yesterday" },
      { word: "Return", line: "His welcome today" },
      { word: "Rest", line: "His promise tomorrow" },
    ]),
});
type Props = z.infer<typeof SL04Schema>;

const GOLD_FILL: React.CSSProperties = {
  backgroundImage: "linear-gradient(180deg, #fff1bd 0%, #e9c46c 30%, #9b6a22 52%, #f1d07c 64%, #b98835 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};
const FRAME_GOLD = "linear-gradient(160deg, #f5dc93 0%, #b88934 30%, #6b4615 55%, #d9b05a 80%, #8a5e1f 100%)";
const STONE = staticFile("textures/cc0/travertine.jpg");
const PLASTER = staticFile("textures/cc0/plaster-aged.jpg");
const LEFT_OPEN_AT = 8; // frames
const RIGHT_OPEN_AT = 26;

/** First frame at which a hinge move reaches its open stop (where the piece "lands"). */
const landingFrame = (delay: number, fps: number, width: number, travelPx: number): number => {
  for (let f = delay; f < delay + fps * 4; f++) if (moveAt("sheet", f, fps, { delay, travelPx, canvasWidth: width }).p >= 0.995) return f;
  return delay + fps;
};

const panelRadius = (w: number) => ({ borderTopLeftRadius: `${w / 2}px ${w * 0.42}px`, borderTopRightRadius: `${w / 2}px ${w * 0.42}px`, borderBottomLeftRadius: 6, borderBottomRightRadius: 6 });

/** A gilded frame around a painted panel. */
const Panel: React.FC<{ w: number; h: number; tone: "lapis" | "oxblood"; children?: React.ReactNode; shade?: number }> = ({ w, h, tone, children, shade = 0 }) => (
  <div style={{ position: "absolute", inset: 0, width: w, height: h, padding: 9, boxSizing: "border-box", background: FRAME_GOLD, ...panelRadius(w), boxShadow: "inset 0 0 0 1px rgba(255,236,180,0.5)" }}>
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        ...panelRadius(w - 18),
        backgroundImage:
          tone === "lapis"
            ? `url(${PLASTER}), radial-gradient(ellipse 90% 70% at 50% 28%, #22407a 0%, #12254d 55%, #0a1530 100%)`
            : `url(${PLASTER}), radial-gradient(ellipse 90% 70% at 50% 30%, #4d1a12 0%, #2c0d09 60%, #1a0705 100%)`,
        backgroundSize: "600px auto, 100% 100%",
        backgroundBlendMode: "soft-light, normal",
        boxShadow: "inset 0 0 0 2px rgba(233,196,108,0.35), inset 0 18px 40px rgba(0,0,0,0.45)",
      }}
    >
      {children}
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: shade }} />
    </div>
  </div>
);

const Cross: React.FC<{ h: number }> = ({ h }) => (
  <div style={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%)", width: h * 0.42, height: h * 0.62 }}>
    <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: h * 0.07, transform: "translateX(-50%)", background: FRAME_GOLD, boxShadow: "0 0 30px rgba(255,200,120,0.25)" }} />
    <div style={{ position: "absolute", top: "28%", left: 0, right: 0, height: h * 0.07, background: FRAME_GOLD }} />
  </div>
);

const WORD_FONT: FitFont = { fontFamily: FONTS.EDITORIAL, fontWeight: 600 };
const LINE_FONT: FitFont = { fontFamily: FONTS.EDITORIAL_ITALIC, fontWeight: 500, fontStyle: "italic" };
/** Panel text width: the painted panel less a generous margin from the gold frame. */
const innerWidth = (w: number) => w - 18 - 56;

const PointFace: React.FC<{ n: number; word: string; line: string; w: number; at: number; wordSize: number; lineSize: number }> = ({ n, word, line, w, at, wordSize, lineSize }) => {
  const m = useMotion();
  const mins = useTypeMins();
  const num = m.move("label", { delay: at });
  const wd = m.move("text", { delay: at + 6 });
  const ln = m.move("text", { delay: at + 11 });
  const inner = innerWidth(w);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: w * 0.12, gap: 6 }}>
      <div style={{ fontFamily: FONTS.CINEMA, fontWeight: 700, fontSize: w * 0.5, lineHeight: 1, fontVariantNumeric: "lining-nums", ...GOLD_FILL, opacity: num.clamped, transform: `translateY(${(1 - num.p) * -14}px) scale(${0.9 + 0.1 * num.p})`, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.5))" }}>{n}</div>
      <div style={{ width: w * 0.26, height: 2, background: "linear-gradient(90deg, rgba(233,196,108,0), #e9c46c, rgba(233,196,108,0))", transform: `scaleX(${wd.clamped})`, margin: "6px 0 10px" }} />
      <div style={{ opacity: wd.clamped, transform: `translateY(${(1 - wd.p) * 12}px)` }}>
        <FitBlock text={word} label={`SL-04 point ${n}`} font={WORD_FONT} maxWidth={inner} maxHeight={wordSize * 1.15} minSize={Math.min(40, wordSize)} maxSize={wordSize} maxLines={1} lineHeight={1.1} color={WARM_WHITE} style={{ width: inner }} />
      </div>
      <div style={{ opacity: ln.clamped * 0.95, transform: `translateY(${(1 - ln.p) * 10}px)` }}>
        <FitBlock text={line} label={`SL-04 line ${n}`} font={LINE_FONT} maxWidth={inner} maxHeight={lineSize * 2.4} minSize={Math.min(mins.reference + 6, lineSize)} maxSize={lineSize} maxLines={2} lineHeight={1.15} color={WARM_WHITE_DIM} style={{ width: inner }} />
      </div>
    </div>
  );
};

const Candle: React.FC<{ x: number; baseY: number; seed: number }> = ({ x, baseY, seed }) => {
  const m = useMotion();
  const t = m.frame / m.fps;
  const flick = (Math.sin(t * 9.1 + seed) * 0.6 + Math.sin(t * 13.7 + seed * 2) * 0.4) * m.rest;
  const ch = 170;
  return (
    <>
      <div style={{ position: "absolute", left: x - 230, top: baseY - ch - 260, width: 460, height: 460, background: `radial-gradient(circle, rgba(255,180,90,${0.2 + 0.02 * flick}) 0%, rgba(255,150,70,0.07) 35%, rgba(255,150,70,0) 65%)` }} />
      <div style={{ position: "absolute", left: x - 19, top: baseY - ch, width: 38, height: ch, borderRadius: "4px 4px 2px 2px", background: "linear-gradient(90deg, #8f7d62 0%, #efe3c8 38%, #fbf3df 52%, #c9b796 80%, #7d6a50 100%)" }} />
      <div style={{ position: "absolute", left: x - 1.5, top: baseY - ch - 10, width: 3, height: 12, background: "#2a1d12" }} />
      <div
        style={{
          position: "absolute",
          left: x - 11,
          top: baseY - ch - 52,
          width: 22,
          height: 46,
          borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%",
          background: "radial-gradient(ellipse 50% 60% at 50% 72%, #fffbe8 0%, #ffe39a 35%, #ffad42 70%, rgba(255,120,40,0) 100%)",
          transformOrigin: "50% 100%",
          transform: `skewX(${flick * 4}deg) scaleY(${1 + flick * 0.06})`,
        }}
      />
    </>
  );
};

export const SL04_HingedTriptych: React.FC<Props> = (props) => {
  const { points } = SL04Schema.parse(props);
  const m = useMotion();
  const { width } = useVideoConfig();
  const box = useSafeBox();
  const W = Math.floor(box.width / 3);
  const ledgeH = 22;
  const H = box.height - ledgeH - 6;
  const top = box.top + (box.height - H - ledgeH) / 2;
  const left = width / 2 - 1.5 * W;
  const travel = Math.PI * W;

  const leftHinge = m.move("sheet", { delay: LEFT_OPEN_AT, travelPx: travel });
  const rightHinge = m.move("sheet", { delay: RIGHT_OPEN_AT, travelPx: travel });
  const leftLand = React.useMemo(() => landingFrame(LEFT_OPEN_AT, m.fps, width, travel), [m.fps, width, travel]);
  const rightLand = React.useMemo(() => landingFrame(RIGHT_OPEN_AT, m.fps, width, travel), [m.fps, width, travel]);
  const leftAngle = 180 * (1 - leftHinge.p);
  const rightAngle = -180 * (1 - rightHinge.p);
  // When a wing lands, the rest of the altarpiece gives a little on the ledge.
  const jolt = impulse(m.since(leftLand), { amplitude: 0.5 }) + impulse(m.since(rightLand), { amplitude: 0.5 });
  const intro = m.move("card", { delay: 0 });
  // One size for all three titles and one for all three lines, so the panels match.
  const mins = useTypeMins();
  const inner = innerWidth(W);
  const wordSize = Math.min(...points.map((pt) => fitTextBlock({ text: pt.word, font: WORD_FONT, maxWidth: inner, maxHeight: 70, minSize: 40, maxSize: 60, lineHeight: 1.1, maxLines: 1 }).fontSize));
  const lineSize = Math.min(...points.map((pt) => fitTextBlock({ text: pt.line, font: LINE_FONT, maxWidth: inner, maxHeight: 50, minSize: mins.reference + 6, maxSize: 40, lineHeight: 1.15, maxLines: 1 }).fontSize));
  const shade = (deg: number) => 0.55 * (1 - Math.abs(Math.cos((deg * Math.PI) / 180)));

  const wing = (side: "left" | "right", angle: number, z: number, front: React.ReactNode) => (
    <div style={{ position: "absolute", left: side === "left" ? 0 : 2 * W, top: 0, width: W, height: H, transformStyle: "preserve-3d", transformOrigin: side === "left" ? "100% 50%" : "0% 50%", transform: `translateZ(${z}px) rotateY(${angle}deg)` }}>
      <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden" }}>{front}</div>
      <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
        <Panel w={W} h={H} tone="oxblood" shade={shade(angle)}>
          <Cross h={H} />
        </Panel>
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#120c08" }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(rgba(22,14,9,0.82), rgba(14,9,6,0.9)), url(${STONE})`, backgroundSize: "cover" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 42% 85% at 50% 18%, rgba(255,196,120,0.22) 0%, rgba(255,170,90,0.06) 50%, rgba(0,0,0,0) 80%)" }} />
      {/* the stone ledge */}
      <div style={{ position: "absolute", left: 0, right: 0, top: top + H, height: ledgeH, background: "linear-gradient(180deg, #8a6e50 0%, #5a4634 12%, #3a2c20 50%, #1c140e 100%)", boxShadow: "0 18px 30px rgba(0,0,0,0.6)" }} />
      {/* candlelight caught on the ledge */}
      {[box.left - 120, box.rightX + 120].map((cx) => (
        <div key={cx} style={{ position: "absolute", left: cx - 160, width: 320, top: top + H - 4, height: ledgeH + 8, background: "radial-gradient(ellipse 50% 50% at 50% 30%, rgba(255,190,110,0.35), rgba(255,190,110,0))" }} />
      ))}
      <div style={{ position: "absolute", left: 0, right: 0, top: top + H + ledgeH, bottom: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.55), rgba(0,0,0,0.2))" }} />
      <Candle x={box.left - 120} baseY={top + H} seed={1} />
      <Candle x={box.rightX + 120} baseY={top + H} seed={4} />
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: 3 * W,
          height: H,
          perspective: 2600,
          transformStyle: "preserve-3d",
          opacity: intro.clamped,
          transformOrigin: "50% 100%",
          transform: `translateY(${(1 - intro.p) * 20}px) rotate(${jolt}deg)`,
        }}
      >
        <div style={{ position: "absolute", left: 30, right: 30, bottom: -8, height: 26, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,0.55), rgba(0,0,0,0))" }} />
        <div style={{ position: "absolute", left: W, top: 0, width: W, height: H }}>
          <Panel w={W} h={H} tone="lapis">
            <PointFace n={2} word={points[1].word} line={points[1].line} wordSize={wordSize} lineSize={lineSize} w={W} at={rightLand - 6} />
          </Panel>
        </div>
        {wing("right", rightAngle, 2, <Panel w={W} h={H} tone="lapis" shade={shade(rightAngle)}><PointFace n={3} word={points[2].word} line={points[2].line} wordSize={wordSize} lineSize={lineSize} w={W} at={rightLand + 4} /></Panel>)}
        {wing("left", leftAngle, 4, <Panel w={W} h={H} tone="lapis" shade={shade(leftAngle)}><PointFace n={1} word={points[0].word} line={points[0].line} wordSize={wordSize} lineSize={lineSize} w={W} at={leftLand - 4} /></Panel>)}
      </div>
    </AbsoluteFill>
  );
};
