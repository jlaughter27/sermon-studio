import React, { useMemo } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { getLength, getPointAtLength } from "@remotion/paths";
import { z } from "zod";
import { useHoldMode } from "../../core/choreography";
import { TAU, clamp01, easeInOutCubic, easeOutCubic, easeOutExpo, pr, useTimeline } from "../../core/constants";
import { DrawPath, GoldFoilText } from "../../core/Materials";
import { PeriodicParticles } from "../../core/PeriodicMotion";
import { SafeBox, useSafeBox } from "../../core/SafeBox";
import { TYPE_PROFILES } from "../../core/TypeSystem";

// ─── 1. Deterministic Polar-Aligned SVG Symbol Morpher (<SymbolMorph>) ───────

export type SacredSymbolId =
  | "thorns"
  | "crown"
  | "sword"
  | "plowshare"
  | "scroll"
  | "cross";

export const SACRED_SYMBOL_PATHS: Record<SacredSymbolId, string> = {
  // Jagged woven ring of thorns (centered in 240x240 viewBox)
  thorns:
    "M 120 34 L 142 46 L 168 38 L 176 62 L 202 74 L 192 98 L 210 120 L 192 142 L 202 166 L 176 178 L 168 202 L 142 194 L 120 206 L 98 194 L 72 202 L 64 178 L 38 166 L 48 142 L 30 120 L 48 98 L 38 74 L 64 62 L 72 38 L 98 46 Z",
  // Regal 5-spire royal crown
  crown:
    "M 120 32 L 146 98 L 176 52 L 184 108 L 214 74 L 196 176 L 44 176 L 26 74 L 56 108 L 64 52 L 94 98 Z",
  // Upright double-edged blade
  sword:
    "M 120 22 L 134 52 L 132 148 L 166 152 L 166 164 L 130 164 L 130 202 L 138 214 L 102 214 L 110 202 L 110 164 L 74 164 L 74 152 L 108 148 L 106 52 Z",
  // Curved agricultural plowshare / olive leaf blade
  plowshare:
    "M 124 28 C 168 58 194 108 184 158 C 174 196 138 214 96 208 C 72 204 54 186 58 162 C 62 138 88 126 104 102 C 116 82 114 52 124 28 Z",
  // Unrolled Torah / Scripture scroll
  scroll:
    "M 64 46 L 176 46 L 188 56 L 178 68 L 178 172 L 188 184 L 176 194 L 64 194 L 52 184 L 62 172 L 62 68 L 52 56 Z",
  // Radiant Latin cross
  cross:
    "M 104 26 L 136 26 L 136 82 L 190 82 L 190 114 L 136 114 L 136 214 L 104 214 L 104 114 L 50 114 L 50 82 L 104 82 Z",
};

function sampleAlignedPolygon(d: string, samples = 144): [number, number][] {
  const total = getLength(d);
  const raw: [number, number][] = [];
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < samples; i++) {
    const pt = getPointAtLength(d, (i / samples) * total) ?? { x: 120, y: 120 };
    raw.push([pt.x, pt.y]);
    cx += pt.x;
    cy += pt.y;
  }
  cx /= samples;
  cy /= samples;

  // Rotate starting vertex to the top-most 12-o'clock ray so morphs never twist inside-out
  let bestIdx = 0;
  let bestScore = Infinity;
  for (let i = 0; i < samples; i++) {
    const ang = Math.atan2(raw[i][1] - cy, raw[i][0] - cx);
    const distFromTop = Math.abs(ang + Math.PI / 2);
    if (distFromTop < bestScore) {
      bestScore = distFromTop;
      bestIdx = i;
    }
  }
  return [...raw.slice(bestIdx), ...raw.slice(0, bestIdx)];
}

export const SymbolMorph: React.FC<{
  fromSymbol?: SacredSymbolId;
  toSymbol?: SacredSymbolId;
  fromPath?: string;
  toPath?: string;
  progress: number;
  size?: number;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
}> = ({
  fromSymbol = "thorns",
  toSymbol = "crown",
  fromPath,
  toPath,
  progress,
  size = 220,
  stroke = "#ecc978",
  fill = "rgba(236, 201, 120, 0.12)",
  strokeWidth = 2.4,
}) => {
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : easeInOutCubic(clamp01(progress));
  const dA = fromPath ?? SACRED_SYMBOL_PATHS[fromSymbol];
  const dB = toPath ?? SACRED_SYMBOL_PATHS[toSymbol];

  const [ptsA, ptsB] = useMemo(
    () => [sampleAlignedPolygon(dA, 144), sampleAlignedPolygon(dB, 144)],
    [dA, dB]
  );

  const morphedD = useMemo(() => {
    const coords = ptsA.map(([ax, ay], i) => {
      const [bx, by] = ptsB[i];
      const x = ax + (bx - ax) * p;
      const y = ay + (by - ay) * p;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    return `M ${coords.join(" L ")} Z`;
  }, [ptsA, ptsB, p]);

  // Subtle ember burst peaking at mid-transformation (p = 0.5)
  const burst = holdOnly ? 0 : Math.sin(p * Math.PI);

  return (
    <svg width={size} height={size} viewBox="0 0 240 240" style={{ overflow: "visible" }}>
      {burst > 0.04 &&
        Array.from({ length: 14 }).map((_, i) => {
          const ang = (i / 14) * TAU + pr(i * 19 + 3) * 0.35;
          const rad = 52 + p * 68 * (0.7 + pr(i * 23 + 7) * 0.45);
          const ex = 120 + Math.cos(ang) * rad;
          const ey = 120 + Math.sin(ang) * rad;
          return (
            <circle
              key={i}
              cx={ex}
              cy={ey}
              r={1.6 + pr(i * 11) * 2.2}
              fill={stroke}
              opacity={burst * 0.72}
            />
          );
        })}
      <path
        d={morphedD}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
};

// ─── 2. Visual Exegesis & Scripture X-Ray Stage (<PassageAnnotator>) ─────────

export const ExegesisClauseSchema = z.object({
  tag: z.string().describe("Structural label, e.g. 'A', 'B', 'C', \"B'\", \"A'\""),
  indent: z.number().int().min(0).max(3).default(0),
  text: z.string().describe("Verbatim scripture clause; wrap annotated key phrase in *asterisks*"),
  annotation: z.string().optional().describe("Exegetical marginalia or Greek/Hebrew root note"),
  originalTerm: z.string().optional().describe("Optional Greek/Hebrew lemma, e.g. 'שָׁלוֹם (shālōm)'"),
});

export const ChiasmArcSchema = z.object({
  fromIndex: z.number().int().min(0),
  toIndex: z.number().int().min(1),
  color: z.string().optional(),
});

export const PassageAnnotatorSchema = z.object({
  kicker: z.string().default("VISUAL EXEGESIS · CHIASTIC STRUCTURE"),
  reference: z.string().default("ISAIAH 53:4–5 · ESV"),
  clauses: z.array(ExegesisClauseSchema).min(2).max(7),
  arcs: z.array(ChiasmArcSchema).default([]),
  morphFrom: z.enum(["thorns", "crown", "sword", "plowshare", "scroll", "cross"]).optional(),
  morphTo: z.enum(["thorns", "crown", "sword", "plowshare", "scroll", "cross"]).optional(),
  showGuides: z.boolean().default(false),
});

export type PassageAnnotatorProps = z.infer<typeof PassageAnnotatorSchema>;

export const DEFAULT_EXEGESIS_PROPS: PassageAnnotatorProps = {
  kicker: "SCRIPTURE X-RAY · CHIASTIC MIRROR",
  reference: "ISAIAH 53:5 (ESV)",
  morphFrom: "thorns",
  morphTo: "crown",
  showGuides: false,
  clauses: [
    {
      tag: "A",
      indent: 0,
      text: "But he was *pierced* for our transgressions;",
      originalTerm: "מְחֹלָל · meḥōlāl",
      annotation: "Wounded through",
    },
    {
      tag: "B",
      indent: 1,
      text: "he was *crushed* for our iniquities;",
      originalTerm: "מְדֻכָּא · medukkā",
      annotation: "Shattered under weight",
    },
    {
      tag: "B'",
      indent: 1,
      text: "upon him was the *chastisement* that brought us peace,",
      originalTerm: "שָׁלוֹם · shālōm",
      annotation: "Covenant wholeness restored",
    },
    {
      tag: "A'",
      indent: 0,
      text: "and with his *wounds* we are healed.",
      originalTerm: "נִרְפָּא · nirpā",
      annotation: "Made whole again",
    },
  ],
  arcs: [
    { fromIndex: 0, toIndex: 3, color: "#ecc978" },
    { fromIndex: 1, toIndex: 2, color: "#88c0d0" },
  ],
};

/** Hand-drawn organic SVG ink underline generated deterministically via @remotion/noise */
const HandInkUnderline: React.FC<{
  width: number;
  progress: number;
  color: string;
  seed: number;
}> = ({ width, progress, color, seed }) => {
  const d = useMemo(() => {
    const pts: string[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * width;
      const y = 4 + noise2D(`ink-${seed}`, u * 3.2, 0.5) * 2.2;
      pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [width, seed]);

  return (
    <svg
      width={width}
      height={10}
      style={{ position: "absolute", left: 0, bottom: -5, overflow: "visible", pointerEvents: "none" }}
    >
      <DrawPath d={d} progress={progress} stroke={color} strokeWidth={2.2} opacity={0.9} />
    </svg>
  );
};

export const PassageAnnotator: React.FC<PassageAnnotatorProps> = (rawProps) => {
  const props = PassageAnnotatorSchema.parse(rawProps);
  const { frame, t } = useTimeline();
  const { width, height } = useVideoConfig();
  const holdOnly = useHoldMode();
  const safe = useSafeBox();
  const profile = TYPE_PROFILES["editorial-exegesis"];

  const count = props.clauses.length;
  const rowGap = count >= 5 ? 64 : 78;
  const blockTop = Math.round(safe.top + Math.max(82, (safe.height - count * rowGap) * 0.52));
  const morphP = holdOnly ? 1 : clamp01((frame - 18) / 135);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 80% 90% at 50% 45%, #161b24 0%, #0d1017 62%, #080a0e 100%)",
        overflow: "hidden",
      }}
    >
      <PeriodicParticles t={t} width={width} height={height} count={36} primaryColor="#ecc978" seed={404} />

      {/* Right-wing symbolic transformation (e.g. Thorns -> Royal Crown) */}
      {props.morphFrom && props.morphTo && width / height >= 1.5 && (
        <div
          style={{
            position: "absolute",
            right: Math.max(24, Math.round((safe.left - 190) * 0.5)),
            top: Math.round(height * 0.5 - 95),
            opacity: 0.78,
            transform: `scale(${1 + 0.015 * Math.sin(TAU * t)})`,
            pointerEvents: "none",
          }}
        >
          <SymbolMorph
            fromSymbol={props.morphFrom}
            toSymbol={props.morphTo}
            progress={morphP}
            size={190}
          />
        </div>
      )}

      {/* Left-gutter Chiastic Mirror Arcs connecting parallel clauses (A <-> A', B <-> B') */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {props.arcs.map((arc, idx) => {
          if (arc.fromIndex >= count || arc.toIndex >= count) return null;
          const y1 = blockTop + arc.fromIndex * rowGap + 22;
          const y2 = blockTop + arc.toIndex * rowGap + 22;
          const xAnchor = safe.left + 8;
          const span = Math.abs(arc.toIndex - arc.fromIndex);
          const xCtrl = Math.max(28, xAnchor - 42 - span * 28);
          const arcD = `M ${xAnchor} ${y1} C ${xCtrl} ${y1}, ${xCtrl} ${y2}, ${xAnchor} ${y2}`;
          const arcP = holdOnly ? 1 : easeOutExpo(clamp01((frame - (24 + idx * 18)) / 46));
          const col = arc.color ?? "#ecc978";
          return (
            <g key={idx}>
              <DrawPath d={arcD} progress={arcP} stroke={col} strokeWidth={2} opacity={0.78} spark />
              <circle cx={xAnchor} cy={y1} r={3.5} fill={col} opacity={arcP} />
              <circle cx={xAnchor} cy={y2} r={3.5} fill={col} opacity={arcP} />
            </g>
          );
        })}
      </svg>

      <SafeBox
        showGuides={props.showGuides}
        style={{
          alignItems: "flex-start",
          justifyContent: "flex-start",
          textAlign: "left",
          padding: "12px 24px",
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid rgba(236, 201, 120, 0.22)",
            paddingBottom: 14,
            marginBottom: 24,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01(frame / 24)),
          }}
        >
          <span
            style={{
              font: `600 15px/1 ${profile.mono}`,
              letterSpacing: "0.22em",
              color: "#ecc978",
              textTransform: "uppercase",
            }}
          >
            {props.kicker}
          </span>
          <span
            style={{
              font: `600 15px/1 ${profile.mono}`,
              letterSpacing: "0.18em",
              color: "#c8c2b6",
              textTransform: "uppercase",
            }}
          >
            {props.reference}
          </span>
        </div>

        {/* Annotated Parallel Clauses */}
        <div style={{ display: "flex", flexDirection: "column", gap: count >= 5 ? 18 : 24, width: "100%" }}>
          {props.clauses.map((cl, i) => {
            const delay = 10 + i * 16;
            const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - delay) / 28));
            const inkP = holdOnly ? 1 : easeOutCubic(clamp01((frame - (delay + 14)) / 26));
            const segments = cl.text.split(/(\*[^*]+\*)/g);
            const fontSize = count >= 5 ? 27 : 32;

            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 20,
                  paddingLeft: cl.indent * 38,
                  opacity: p,
                  transform: `translateX(${(1 - p) * 18}px)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: 16, flex: 1 }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: 34,
                      padding: "3px 8px",
                      borderRadius: 6,
                      background: "rgba(236, 201, 120, 0.14)",
                      border: "1px solid rgba(236, 201, 120, 0.36)",
                      font: `700 13px/1 ${profile.mono}`,
                      color: "#ecc978",
                    }}
                  >
                    {cl.tag}
                  </span>

                  <div
                    style={{
                      font: `450 ${fontSize}px/1.32 ${profile.display}`,
                      color: "#f5f1e8",
                    }}
                  >
                    {segments.map((seg, si) => {
                      if (seg.startsWith("*") && seg.endsWith("*") && seg.length > 2) {
                        const word = seg.slice(1, -1);
                        const approxW = Math.max(48, Math.round(word.length * fontSize * 0.54));
                        return (
                          <span key={si} style={{ position: "relative", display: "inline-block" }}>
                            <GoldFoilText>{word}</GoldFoilText>
                            <HandInkUnderline width={approxW} progress={inkP} color="#ecc978" seed={i * 17 + si} />
                          </span>
                        );
                      }
                      return <React.Fragment key={si}>{seg}</React.Fragment>;
                    })}
                  </div>
                </div>

                {/* Original Greek/Hebrew Lemma + Exegetical Note Pill */}
                {(cl.originalTerm || cl.annotation) && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      flexShrink: 0,
                      opacity: inkP,
                    }}
                  >
                    {cl.originalTerm && (
                      <span
                        style={{
                          font: `600 15px/1.2 ${profile.body}`,
                          color: "#ecc978",
                        }}
                      >
                        <bdi>{cl.originalTerm}</bdi>
                      </span>
                    )}
                    {cl.annotation && (
                      <span
                        style={{
                          font: `500 13px/1.2 ${profile.mono}`,
                          color: "#9aa3b2",
                          letterSpacing: "0.04em",
                        }}
                      >
                        {cl.annotation}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── 3. Liturgical Creed & Congregational Responsive Reader (<LiturgicalReaderStage>) ─

export const LiturgicalStanzaSchema = z.object({
  speaker: z.enum(["leader", "all"]),
  text: z.string(),
});

export const LiturgicalReaderSchema = z.object({
  kicker: z.string().default("CONGREGATIONAL CONFESSION · APOSTLES' CREED"),
  title: z.string().default("We Believe"),
  stanzas: z.array(LiturgicalStanzaSchema).min(1).max(6),
  showGuides: z.boolean().default(false),
});

export type LiturgicalReaderProps = z.infer<typeof LiturgicalReaderSchema>;

export const LiturgicalReaderStage: React.FC<LiturgicalReaderProps> = (rawProps) => {
  const props = LiturgicalReaderSchema.parse(rawProps);
  const { frame, t } = useTimeline();
  const { width, height } = useVideoConfig();
  const holdOnly = useHoldMode();
  const profile = TYPE_PROFILES["sacred-cinema"];

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #120f0d 0%, #1c1612 52%, #100d0b 100%)",
        overflow: "hidden",
      }}
    >
      <PeriodicParticles t={t} width={width} height={height} count={42} primaryColor="#f0cc7e" seed={512} />
      <SafeBox
        showGuides={props.showGuides}
        style={{ alignItems: "flex-start", textAlign: "left", padding: "16px 28px", gap: 18 }}
      >
        <div
          style={{
            font: `600 15px/1 ${profile.mono}`,
            letterSpacing: "0.22em",
            color: "#e6c070",
            textTransform: "uppercase",
          }}
        >
          {props.kicker}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22, width: "100%", marginTop: 6 }}>
          {props.stanzas.map((st, idx) => {
            const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - idx * 22) / 28));
            const isAll = st.speaker === "all";
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 18,
                  paddingLeft: isAll ? 18 : 0,
                  borderLeft: isAll ? "3px solid #ecc978" : "3px solid rgba(255,255,255,0.12)",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 14}px)`,
                }}
              >
                <span
                  style={{
                    minWidth: 74,
                    paddingTop: 6,
                    font: `700 12px/1 ${profile.mono}`,
                    letterSpacing: "0.16em",
                    color: isAll ? "#ecc978" : "#9c9488",
                    textTransform: "uppercase",
                  }}
                >
                  {isAll ? "ALL" : "LEADER"}
                </span>
                <div
                  style={{
                    font: `${isAll ? 600 : 400} ${isAll ? 34 : 28}px/1.3 ${profile.body}`,
                    color: isAll ? "#faf6ee" : "#b8afa2",
                  }}
                >
                  {st.text}
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
