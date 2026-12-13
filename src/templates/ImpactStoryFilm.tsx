import React from "react";
import { AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { TAU, clamp01, easeOutCubic, easeOutExpo, pr } from "../core/constants";
import { DrawPath } from "../core/Materials";
import { AutoCalligraphy, CountUp, LiningNumeral, V51_FONTS } from "../core/Typography";
import { PeriodicParticles } from "../core/PeriodicMotion";

// ─── Reusable Vision Sunday / Annual Impact Story JSON Schema ────────────────

const StatCardSchema = z.object({
  value: z.number(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  label: z.string(),
  sub: z.string().optional(),
  accent: z.enum(["primary", "secondary", "highlight"]).default("primary"),
});

export const ImpactBeatSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("opener"),
    durationFrames: z.number().default(180),
    kicker: z.string(),
    titleLine1: z.string(),
    titleLine2: z.string().optional(),
    subtitle: z.string(),
    footnote: z.string().optional(),
  }),
  z.object({
    type: z.literal("gratitude"),
    durationFrames: z.number().default(180),
    leadIn: z.string().optional(),
    calligraphy: z.string(),
    message: z.string(),
  }),
  z.object({
    type: z.literal("hero-stat"),
    durationFrames: z.number().default(210),
    heading: z.string(),
    value: z.number(),
    prefix: z.string().optional(),
    suffix: z.string().optional(),
    label: z.string(),
    pills: z.array(z.string()).default([]),
  }),
  z.object({
    type: z.literal("stat-trio"),
    durationFrames: z.number().default(210),
    heading: z.string(),
    subtitle: z.string().optional(),
    cards: z.array(StatCardSchema).min(2).max(3),
    playfulTilt: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("bar-chart"),
    durationFrames: z.number().default(240),
    heading: z.string(),
    heroValue: z.number(),
    heroLabel: z.string(),
    heroSub: z.string().optional(),
    chartTitle: z.string(),
    bars: z.array(z.object({ label: z.string(), value: z.number(), peak: z.boolean().optional() })),
  }),
  z.object({
    type: z.literal("cadence-clock"),
    durationFrames: z.number().default(240),
    heading: z.string(),
    subtitle: z.string().optional(),
    ticks: z.array(
      z.object({
        cadence: z.string(),
        headline: z.string(),
        detail: z.string(),
        highlight: z.boolean().optional(),
      })
    ),
  }),
  z.object({
    type: z.literal("climax"),
    durationFrames: z.number().default(240),
    kicker: z.string(),
    value: z.number(),
    calligraphy: z.string(),
    message: z.string(),
  }),
  z.object({
    type: z.literal("finale"),
    durationFrames: z.number().default(210),
    calligraphyLine1: z.string(),
    calligraphyLine2: z.string().optional(),
    message: z.string(),
    footer: z.string().optional(),
  }),
]);

export const ImpactStorySchema = z.object({
  palette: z
    .object({
      bg: z.string(),
      cardBg: z.string(),
      ink: z.string(),
      mutedInk: z.string(),
      primary: z.string(),
      secondary: z.string(),
      highlight: z.string(),
      gold: z.string(),
    })
    .default({
      bg: "#fdfaf1",
      cardBg: "#fffcf4",
      ink: "#243625",
      mutedInk: "#4c5b4a",
      primary: "#c67134",
      secondary: "#243625",
      highlight: "#9e2d2d",
      gold: "#e5b854",
    }),
  beats: z.array(ImpactBeatSchema).min(1),
});

export type ImpactStoryProps = z.infer<typeof ImpactStorySchema>;
type Palette = ImpactStoryProps["palette"];

const SparkleBurst: React.FC<{ cx: number; cy: number; triggerFrame: number; color: string; accent: string }> = ({
  cx,
  cy,
  triggerFrame,
  color,
  accent,
}) => {
  const frame = useCurrentFrame();
  const dt = frame - triggerFrame;
  if (dt < 0 || dt > 48) return null;
  const p = clamp01(dt / 46);
  const spread = easeOutExpo(p) * 165;
  const fade = dt < 8 ? dt / 8 : clamp01(1 - (dt - 14) / 32);

  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {Array.from({ length: 16 }).map((_, i) => {
        const ang = (i / 16) * TAU + pr(i + triggerFrame) * 0.25;
        const r = spread * (0.65 + pr(i * 7 + 3) * 0.5);
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r;
        const sz = (5 + pr(i * 11) * 6) * (1 - p * 0.35);
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${dt * 4 + i * 25})`} opacity={fade * 0.85}>
            <path
              d={`M 0 ${-sz} L ${sz * 0.25} ${-sz * 0.25} L ${sz} 0 L ${sz * 0.25} ${sz * 0.25} L 0 ${sz} L ${-sz * 0.25} ${sz * 0.25} L ${-sz} 0 L ${-sz * 0.25} ${-sz * 0.25} Z`}
              fill={i % 2 === 0 ? color : accent}
            />
          </g>
        );
      })}
    </svg>
  );
};

const FlourishRule: React.FC<{ delay: number; color: string; gold: string; width?: number }> = ({
  delay,
  color,
  gold,
  width = 400,
}) => {
  const frame = useCurrentFrame();
  const p = easeOutCubic(clamp01((frame - delay) / 24));
  return (
    <svg width={width} height={22} viewBox={`0 0 ${width} 22`} style={{ display: "block", margin: "10px auto 22px" }}>
      <DrawPath d={`M 12 11 Q ${width * 0.25} 3, ${width * 0.5} 11 T ${width - 12} 11`} stroke={color} strokeWidth={2.6} progress={p} />
      <circle cx={width / 2} cy={11} r={4.5 * p} fill={gold} stroke={color} strokeWidth={1.6} />
    </svg>
  );
};

const BeatEnvelope: React.FC<{ duration: number; holdEnd?: boolean; children: React.ReactNode }> = ({
  duration,
  holdEnd = false,
  children,
}) => {
  const frame = useCurrentFrame();
  const op = Math.min(clamp01(frame / 14), holdEnd ? 1 : clamp01((duration - frame) / 14));
  return (
    <AbsoluteFill
      style={{
        opacity: op,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "80px 180px",
        boxSizing: "border-box",
        textAlign: "center",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const RenderBeat: React.FC<{
  beat: z.infer<typeof ImpactBeatSchema>;
  palette: Palette;
  isLast: boolean;
}> = ({ beat, palette, isLast }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const resolveColor = (key: "primary" | "secondary" | "highlight") =>
    key === "highlight" ? palette.highlight : key === "secondary" ? palette.secondary : palette.primary;

  switch (beat.type) {
    case "opener":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <div
            style={{
              fontFamily: V51_FONTS.TYPEWRITER,
              fontSize: 28,
              letterSpacing: "0.14em",
              color: palette.primary,
              padding: "8px 28px",
              border: `2px solid ${palette.primary}`,
              borderRadius: 999,
              marginBottom: 20,
              opacity: clamp01((frame - 10) / 16),
            }}
          >
            {beat.kicker}
          </div>
          <AutoCalligraphy text={beat.titleLine1} maxWidth={1280} maxSize={140} delay={20} duration={36} colors={[palette.ink, palette.ink]} />
          {beat.titleLine2 && (
            <AutoCalligraphy
              text={beat.titleLine2}
              maxWidth={1280}
              maxSize={140}
              delay={42}
              duration={36}
              colors={[palette.primary, palette.highlight]}
              style={{ marginTop: -18 }}
            />
          )}
          <FlourishRule delay={68} color={palette.primary} gold={palette.gold} />
          <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 36, color: palette.ink, opacity: clamp01((frame - 74) / 20) }}>
            {beat.subtitle}
          </div>
          {beat.footnote && (
            <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 24, color: palette.mutedInk, marginTop: 14, opacity: clamp01((frame - 96) / 20) }}>
              {beat.footnote}
            </div>
          )}
        </BeatEnvelope>
      );

    case "gratitude":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          {beat.leadIn && (
            <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 34, color: palette.ink, marginBottom: 8, opacity: clamp01((frame - 8) / 16) }}>
              {beat.leadIn}
            </div>
          )}
          <AutoCalligraphy
            text={beat.calligraphy}
            maxWidth={1320}
            maxSize={136}
            delay={16}
            duration={38}
            colors={[palette.primary, palette.highlight]}
          />
          <FlourishRule delay={50} color={palette.primary} gold={palette.gold} />
          <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 34, lineHeight: 1.48, color: palette.ink, maxWidth: 1080, opacity: clamp01((frame - 56) / 20) }}>
            {beat.message}
          </div>
          <SparkleBurst cx={960} cy={470} triggerFrame={54} color={palette.gold} accent={palette.primary} />
        </BeatEnvelope>
      );

    case "hero-stat":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <AutoCalligraphy text={beat.heading} maxWidth={1180} maxSize={112} delay={8} duration={34} colors={[palette.ink, palette.ink]} />
          <LiningNumeral size={210} color={palette.primary} style={{ marginTop: 10 }}>
            <CountUp target={beat.value} startFrame={22} duration={44} prefix={beat.prefix} suffix={beat.suffix} />
          </LiningNumeral>
          <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 42, color: palette.ink, marginTop: 14 }}>
            {beat.label}
          </div>
          {beat.pills.length > 0 && (
            <div style={{ display: "flex", gap: 22, marginTop: 28, opacity: clamp01((frame - 68) / 20) }}>
              {beat.pills.map((pill, i) => (
                <div
                  key={i}
                  style={{
                    backgroundColor: palette.cardBg,
                    border: `2.5px solid ${i % 2 === 0 ? palette.ink : palette.primary}`,
                    borderRadius: 18,
                    padding: "14px 28px",
                    fontFamily: V51_FONTS.TYPEWRITER,
                    fontSize: 28,
                    color: palette.ink,
                  }}
                >
                  {pill}
                </div>
              ))}
            </div>
          )}
          <SparkleBurst cx={960} cy={470} triggerFrame={66} color={palette.gold} accent={palette.primary} />
        </BeatEnvelope>
      );

    case "stat-trio":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <AutoCalligraphy text={beat.heading} maxWidth={1220} maxSize={110} delay={8} duration={34} colors={[palette.ink, palette.ink]} />
          {beat.subtitle && (
            <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 26, color: palette.mutedInk, marginTop: 6, marginBottom: 28, opacity: clamp01((frame - 26) / 16) }}>
              {beat.subtitle}
            </div>
          )}
          <div style={{ display: "flex", gap: 26, justifyContent: "center", width: "100%" }}>
            {beat.cards.map((c, idx) => {
              const start = 22 + idx * 16;
              const pop = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 14, stiffness: 115 } });
              const color = resolveColor(c.accent);
              const rot = beat.playfulTilt ? (idx === 0 ? -2 : idx === 1 ? 1.5 : -1.5) : 0;
              return (
                <div
                  key={idx}
                  style={{
                    width: 400,
                    minHeight: 310,
                    backgroundColor: palette.cardBg,
                    border: `2.5px solid ${color}`,
                    borderRadius: 24,
                    padding: "28px 24px",
                    boxSizing: "border-box",
                    boxShadow: "0 14px 32px rgba(45, 32, 18, 0.1)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: clamp01((frame - start) / 10),
                    transform: `translateY(${(1 - pop) * 32}px) scale(${0.9 + pop * 0.1}) rotate(${rot}deg)`,
                  }}
                >
                  <LiningNumeral size={86} color={color} style={{ marginBottom: 14 }}>
                    <CountUp target={c.value} startFrame={start + 4} duration={40} prefix={c.prefix} suffix={c.suffix} />
                  </LiningNumeral>
                  <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 28, color: palette.ink, marginBottom: 8 }}>{c.label}</div>
                  {c.sub && <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 20, color: palette.mutedInk, lineHeight: 1.32 }}>{c.sub}</div>}
                </div>
              );
            })}
          </div>
        </BeatEnvelope>
      );

    case "bar-chart": {
      const maxVal = Math.max(1, ...beat.bars.map((b) => b.value));
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <AutoCalligraphy text={beat.heading} maxWidth={1120} maxSize={106} delay={8} duration={34} colors={[palette.ink, palette.ink]} />
          <div style={{ display: "flex", alignItems: "baseline", gap: 26, marginTop: 8 }}>
            <LiningNumeral size={156} color={palette.primary}>
              <CountUp target={beat.heroValue} startFrame={18} duration={42} />
            </LiningNumeral>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 36, color: palette.ink }}>{beat.heroLabel}</div>
              {beat.heroSub && <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 24, color: palette.highlight, marginTop: 4 }}>{beat.heroSub}</div>}
            </div>
          </div>
          <div
            style={{
              marginTop: 28,
              padding: "22px 32px 18px",
              backgroundColor: palette.cardBg,
              border: `2px solid ${palette.primary}`,
              borderRadius: 22,
              width: 1120,
            }}
          >
            <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 20, color: palette.mutedInk, marginBottom: 16 }}>
              {beat.chartTitle}
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", height: 210, gap: 14 }}>
              {beat.bars.map((bar, idx) => {
                const grow = spring({ frame: Math.max(0, frame - (40 + idx * 5)), fps, config: { damping: 14, stiffness: 120 } });
                const h = Math.max(10, (bar.value / maxVal) * 160 * grow);
                return (
                  <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                    <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 20, color: bar.peak ? palette.highlight : palette.ink, marginBottom: 5 }}>
                      {bar.value}
                    </div>
                    <div
                      style={{
                        width: "100%",
                        height: h,
                        borderRadius: "10px 10px 4px 4px",
                        background: bar.peak
                          ? `linear-gradient(180deg, ${palette.highlight}, ${palette.primary})`
                          : `linear-gradient(180deg, ${palette.primary}, ${palette.gold})`,
                      }}
                    />
                    <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 20, color: bar.peak ? palette.highlight : palette.mutedInk, marginTop: 6 }}>
                      {bar.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </BeatEnvelope>
      );
    }

    case "cadence-clock":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <AutoCalligraphy text={beat.heading} maxWidth={1180} maxSize={106} delay={8} duration={34} colors={[palette.ink, palette.ink]} />
          {beat.subtitle && (
            <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 25, color: palette.mutedInk, marginBottom: 20 }}>
              {beat.subtitle}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 14, width: 1180 }}>
            {beat.ticks.map((tick, idx) => {
              const start = 28 + idx * 24;
              const pop = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 14, stiffness: 120 } });
              const c = tick.highlight ? palette.highlight : idx % 2 === 0 ? palette.primary : palette.secondary;
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    backgroundColor: palette.cardBg,
                    border: `2.5px solid ${c}`,
                    borderRadius: 16,
                    padding: "14px 26px",
                    opacity: clamp01((frame - start) / 10),
                    transform: `translateX(${(1 - pop) * -42}px)`,
                  }}
                >
                  <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 22, color: "#fffcf4", backgroundColor: c, borderRadius: 10, padding: "7px 16px", minWidth: 220, marginRight: 24 }}>
                    {tick.cadence}
                  </div>
                  <LiningNumeral size={34} color={c} style={{ minWidth: 270, textAlign: "left" }}>
                    {tick.headline}
                  </LiningNumeral>
                  <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 24, color: palette.ink }}>{tick.detail}</div>
                </div>
              );
            })}
          </div>
        </BeatEnvelope>
      );

    case "climax":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 28, letterSpacing: "0.14em", color: palette.primary }}>
            {beat.kicker}
          </div>
          <LiningNumeral size={240} color={palette.highlight} style={{ marginTop: 8 }}>
            <CountUp target={beat.value} startFrame={18} duration={50} />
          </LiningNumeral>
          <AutoCalligraphy text={beat.calligraphy} maxWidth={920} maxSize={132} delay={44} duration={36} colors={[palette.ink, palette.ink]} />
          <FlourishRule delay={74} color={palette.primary} gold={palette.gold} />
          <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 32, lineHeight: 1.44, color: palette.ink, maxWidth: 960, opacity: clamp01((frame - 80) / 20) }}>
            {beat.message}
          </div>
          <SparkleBurst cx={960} cy={430} triggerFrame={68} color={palette.gold} accent={palette.highlight} />
        </BeatEnvelope>
      );

    case "finale":
      return (
        <BeatEnvelope duration={beat.durationFrames} holdEnd={isLast}>
          <AutoCalligraphy text={beat.calligraphyLine1} maxWidth={1280} maxSize={126} delay={12} duration={38} colors={[palette.ink, palette.ink]} />
          {beat.calligraphyLine2 && (
            <AutoCalligraphy
              text={beat.calligraphyLine2}
              maxWidth={1120}
              maxSize={134}
              delay={38}
              duration={34}
              colors={[palette.primary, palette.highlight]}
              style={{ marginTop: -18 }}
            />
          )}
          <FlourishRule delay={64} color={palette.primary} gold={palette.gold} />
          <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 34, color: palette.ink, opacity: clamp01((frame - 70) / 20) }}>
            {beat.message}
          </div>
          {beat.footer && (
            <div style={{ fontFamily: V51_FONTS.TYPEWRITER, fontSize: 25, letterSpacing: "0.1em", color: palette.highlight, marginTop: 18, opacity: clamp01((frame - 96) / 20) }}>
              {beat.footer}
            </div>
          )}
          <SparkleBurst cx={960} cy={420} triggerFrame={68} color={palette.gold} accent={palette.primary} />
        </BeatEnvelope>
      );
  }
};

/**
 * Sermon Studio V5.1 — Reusable Vision Sunday / Annual Impact Story Film.
 * Driven entirely by a clean JSON story spec (see `decks/vision-impact-sample.json`).
 */
export const ImpactStoryFilm: React.FC<ImpactStoryProps> = ({ palette, beats }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = (frame % durationInFrames) / durationInFrames;

  let cursor = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg, overflow: "hidden" }}>
      {/* Clean decorative scalloped-inspired corner border */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <rect x={44} y={40} width={width - 88} height={height - 80} rx={36} fill="none" stroke={palette.primary} strokeWidth={4} opacity={0.75} />
        <rect
          x={64}
          y={60}
          width={width - 128}
          height={height - 120}
          rx={28}
          fill="none"
          stroke={palette.primary}
          strokeWidth={2}
          strokeDasharray="4 10"
          opacity={0.65}
        />
      </svg>

      <PeriodicParticles
        t={t}
        width={width}
        height={height}
        seed={91}
        count={48}
        primaryColor={palette.gold}
        secondaryColor={palette.primary}
        darkBg={false}
        centerQuiet={0.25}
      />

      {beats.map((beat, idx) => {
        const from = cursor;
        cursor += beat.durationFrames;
        return (
          <Sequence key={idx} from={from} durationInFrames={beat.durationFrames}>
            <RenderBeat beat={beat} palette={palette} isLast={idx === beats.length - 1} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
