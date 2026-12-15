import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { z } from "zod";
import { pr, TAU } from "../../core/constants";
import { FitBlock } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins, window01, WARM_WHITE } from "./shared";

/**
 * SL-05 · Response / closing — "Constellation".
 * In a night sky, stars ignite one at a time and are joined by drawn lines into a cross; when the
 * last star is reached the crossing blooms with light, and the invitation settles beside it.
 */
export const SL05Schema = z.object({
  line: z.string().default("Come as you are."),
  subline: z.string().default("There is room at the table"),
});
type Props = z.infer<typeof SL05Schema>;

const STAR = "#fff6e2";
const LINE = "rgba(255,236,200,0.85)";
/** The constellation in units (crossing at 0,0; 300 units tall): a true upright and a level crossbar. */
const STARS = { T: [0, -112], C: [0, -8], L: [-104, -8], R: [104, -8], M: [0, 86], F: [0, 188] } as const;
type Key = keyof typeof STARS;
/** Lines in drawing order: [from, to, start s, end s]. */
const SEGMENTS: [Key, Key, number, number][] = [
  ["T", "C", 0.55, 0.95],
  ["C", "L", 1.02, 1.42],
  ["C", "R", 1.02, 1.42],
  ["C", "M", 1.48, 1.8],
  ["M", "F", 1.84, 2.18],
];
const IGNITE: Record<Key, number> = { T: 0.38, C: 0.95, L: 1.42, R: 1.42, M: 1.8, F: 2.18 };
const BLOOM_AT = 2.2;

const SkyField: React.FC = () => {
  const m = useMotion();
  const { width, height } = useVideoConfig();
  const t = m.frame / m.fps;
  const stars = React.useMemo(
    () => Array.from({ length: 170 }, (_, i) => ({ x: pr(i * 1.31) * width, y: pr(i * 2.77) * height, r: 0.6 + pr(i * 3.9) ** 3 * 2.2, a: 0.25 + pr(i * 5.3) * 0.6, ph: pr(i * 7.7) * TAU, hz: 0.4 + pr(i * 9.1) * 0.8 })),
    [width, height]
  );
  return (
    <>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #05040c 0%, #0b0818 55%, #160f26 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(118deg, rgba(0,0,0,0) 30%, rgba(120,110,170,0.10) 46%, rgba(170,150,190,0.08) 52%, rgba(0,0,0,0) 68%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 30% 40% at 78% 30%, rgba(40,120,140,0.10), rgba(0,0,0,0) 70%), radial-gradient(ellipse 34% 46% at 14% 78%, rgba(120,60,130,0.10), rgba(0,0,0,0) 70%)" }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={STAR} opacity={s.a * (1 + 0.25 * Math.sin(t * s.hz * TAU + s.ph) * m.rest)} />
        ))}
      </svg>
    </>
  );
};

/** A star with a soft halo and a four-point glint that flares as it ignites, then calms. */
const Star: React.FC<{ x: number; y: number; at: number; sec: number; size: number }> = ({ x, y, at, sec, size }) => {
  const k = window01(sec, at, at + 0.25);
  if (k <= 0) return null;
  const flare = Math.max(0, Math.sin(Math.PI * window01(sec, at, at + 0.9)));
  const glint = size * (2.2 + 3.2 * flare);
  return (
    <g opacity={k}>
      <circle cx={x} cy={y} r={size * (4 + 3 * flare)} fill="url(#sl05halo)" />
      <rect x={x - glint} y={y - 1.3} width={glint * 2} height={2.6} fill="url(#sl05glintH)" />
      <rect x={x - 1.3} y={y - glint} width={2.6} height={glint * 2} fill="url(#sl05glintV)" />
      <circle cx={x} cy={y} r={size * (0.9 + 0.3 * flare)} fill={STAR} />
    </g>
  );
};

export const SL05_Constellation: React.FC<Props> = (props) => {
  const { line, subline } = SL05Schema.parse(props);
  const m = useMotion();
  const { width, height } = useVideoConfig();
  const box = useSafeBox();
  const mins = useTypeMins();
  const sec = m.hold ? 99 : m.frame / m.fps;

  const unit = (box.height * 0.84) / 300;
  const cx = box.left + 150 * unit;
  const cy = box.top + box.height / 2 - 38 * unit;
  const P = (k: Key) => [cx + STARS[k][0] * unit, cy + STARS[k][1] * unit] as const;
  const bloom = window01(sec, BLOOM_AT, BLOOM_AT + 0.8);
  const textLeft = cx + 158 * unit;
  const textW = box.rightX - textLeft;
  const ln = m.move("text", { delay: Math.round(1.9 * m.fps) });
  const sub = m.move("text", { delay: Math.round(2.3 * m.fps) });
  const rule = m.move("label", { delay: Math.round(2.2 * m.fps) });

  return (
    <AbsoluteFill>
      <SkyField />
      <AbsoluteFill style={{ background: `radial-gradient(circle ${220 * unit}px at ${cx}px ${cy}px, rgba(255,214,150,${0.22 * bloom}) 0%, rgba(255,190,130,${0.08 * bloom}) 45%, rgba(0,0,0,0) 100%)` }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="sl05halo">
            <stop offset="0" stopColor="#fff3d6" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="#ffd9a0" stopOpacity="0.18" />
            <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sl05glintH" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor={STAR} stopOpacity="0" />
            <stop offset="0.5" stopColor={STAR} stopOpacity="0.95" />
            <stop offset="1" stopColor={STAR} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sl05glintV" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={STAR} stopOpacity="0" />
            <stop offset="0.5" stopColor={STAR} stopOpacity="0.95" />
            <stop offset="1" stopColor={STAR} stopOpacity="0" />
          </linearGradient>
        </defs>
        {SEGMENTS.map(([a, b, s0, s1], i) => {
          const [x0, y0] = P(a);
          const [x1, y1] = P(b);
          const len = Math.hypot(x1 - x0, y1 - y0);
          const k = window01(sec, s0, s1);
          if (k <= 0) return null;
          const hx = x0 + (x1 - x0) * k;
          const hy = y0 + (y1 - y0) * k;
          const drawing = k < 1;
          return (
            <g key={i}>
              <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgba(255,214,160,0.18)" strokeWidth={15} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - k)} />
              <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={LINE} strokeWidth={4.6} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - k)} />
              {drawing && <circle cx={hx} cy={hy} r={12} fill="url(#sl05halo)" />}
              {drawing && <circle cx={hx} cy={hy} r={3.2} fill={STAR} />}
            </g>
          );
        })}
        {(Object.keys(STARS) as Key[]).map((k) => {
          const [x, y] = P(k);
          return <Star key={k} x={x} y={y} at={IGNITE[k]} sec={sec} size={k === "C" ? 5.6 : 4.4} />;
        })}
      </svg>
      <div style={{ position: "absolute", left: textLeft, width: textW, top: box.top, height: box.height, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start" }}>
        <div style={{ opacity: ln.clamped, transform: `translateX(${(1 - ln.p) * -24}px)` }}>
          <FitBlock text={line} label="SL-05 line" font={{ fontFamily: FONTS.EDITORIAL_ITALIC, fontWeight: 500, fontStyle: "italic" }} maxWidth={textW} maxHeight={box.height * 0.62} minSize={mins.statement} maxSize={150} maxLines={2} lineHeight={1.02} align="left" color={WARM_WHITE} style={{ textShadow: "0 0 30px rgba(255,214,160,0.18)" }} />
        </div>
        <div style={{ width: 90, height: 2, margin: "38px 0 20px", background: "linear-gradient(90deg, #e8c27a, rgba(232,194,122,0))", transform: `scaleX(${rule.clamped})`, transformOrigin: "left" }} />
        <div style={{ opacity: sub.clamped, transform: `translateX(${(1 - sub.p) * -16}px)` }}>
          <FitBlock text={subline} label="SL-05 subline" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.12em" }} maxWidth={Math.min(textW, 340)} maxHeight={96} minSize={mins.kicker + 4} maxSize={32} maxLines={2} lineHeight={1.3} align="left" color="#e8c27a" style={{ width: "auto" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
