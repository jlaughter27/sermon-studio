import React from "react";
import { AbsoluteFill } from "remotion";
import { noise2D } from "@remotion/noise";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
} from "../core/Materials";
import { ParticleWings, ShaderStage } from "../core/WebGLStage";
import { PRISM_BEAM_SHADER, WATER_CAUSTICS_SHADER } from "../core/ShadersNext";
import {
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../core/constants";

/**
 * S16 — Underwater Caustics & Living Water (Baptism / New Creation)
 * Showcases: bespoke Voronoi optical caustics WebGL2 shader with chromatic
 * dispersion, expanding concentric wing water ripples, silver-aqua rising
 * particles, and Tegaki calligraphy paired with shimmering gold-foil display type.
 */
export const S16_WaterCausticsBaptism: React.FC = () => {
  const { frame, t } = useTimeline();
  const waveP = easeOutExpo((frame - 30) / 38);

  return (
    <AbsoluteFill style={{ background: "#041624", overflow: "hidden" }}>
      {/* Live WebGL2 Voronoi underwater caustics */}
      <ShaderStage fragmentShader={WATER_CAUSTICS_SHADER} />

      {/* Expanding concentric water ripples anchored in the 437px wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {[0, 1, 2, 3].map((ring) => {
          const phaseL = (t + ring * 0.25) % 1;
          const phaseR = (t + ring * 0.25 + 0.125) % 1;
          const rL = 36 + phaseL * 240;
          const rR = 36 + phaseR * 240;
          const opL = Math.sin(phaseL * Math.PI) * 0.34;
          const opR = Math.sin(phaseR * Math.PI) * 0.34;
          return (
            <g key={ring}>
              <circle
                cx={175}
                cy={350}
                r={rL}
                fill="none"
                stroke="#9beeff"
                strokeWidth={1.6}
                opacity={opL}
              />
              <circle
                cx={1725}
                cy={350}
                r={rR}
                fill="none"
                stroke="#9beeff"
                strokeWidth={1.6}
                opacity={opR}
              />
            </g>
          );
        })}
      </svg>

      {/* Luminous silver-aqua light bubbles in the wings */}
      <ParticleWings
        count={110}
        color="178, 240, 255"
        wingsOnly
        maxRadius={7.5}
        opacity={0.58}
        seed={16}
      />

      {/* Quiet sapphire reading cushion behind SafeBox for razor contrast */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 46% 68% at 50% 50%, rgba(3, 18, 32, 0.72) 0%, rgba(3, 18, 32, 0.24) 70%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox style={{ padding: "0 24px" }}>
        <MaskedLine delay={4} duration={24} distance={20}>
          <div
            style={{
              font: `600 16px/1 ${FONTS.MONO}`,
              letterSpacing: 6,
              color: "#9ae8f8",
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            BAPTISM SUNDAY · NEW CREATION
          </div>
        </MaskedLine>

        <CalligraphyWrite
          text="Made New"
          size={86}
          delay={10}
          duration={46}
          variant="cream"
          style={{ marginBottom: 8 }}
        />

        <MaskedLine delay={22} duration={30} distance={54}>
          <div
            style={{
              font: `400 62px/1.16 ${FONTS.DISPLAY}`,
              color: "#f7fcff",
              textShadow: "0 10px 34px rgba(2, 16, 28, 0.65)",
            }}
          >
            Buried with Him.
          </div>
        </MaskedLine>

        <MaskedLine delay={32} duration={32} distance={54}>
          <div
            style={{
              font: `400 62px/1.16 ${FONTS.DISPLAY}`,
              color: "#f7fcff",
              textShadow: "0 10px 34px rgba(2, 16, 28, 0.65)",
            }}
          >
            Raised to walk in{" "}
            <GoldFoilText>newness of life.</GoldFoilText>
          </div>
        </MaskedLine>

        {/* Subtle flowing water-wave divider */}
        <svg width={260} height={26} style={{ marginTop: 24, overflow: "visible" }}>
          <DrawPath
            d="M 10 13 Q 45 2, 80 13 T 150 13 T 220 13 T 250 13"
            progress={waveP}
            stroke="#9ae8f8"
            strokeWidth={1.8}
            opacity={0.78}
            spark
            sparkColor="#ffffff"
          />
        </svg>

        <MaskedLine delay={46} duration={24} distance={18}>
          <div
            style={{
              font: `600 19px/1 ${FONTS.CINEMA}`,
              letterSpacing: 7,
              color: "#f2d28c",
              marginTop: 14,
            }}
          >
            ROMANS 6:4
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * Procedural Gothic Stained-Glass Rose Window (12-fold symmetry).
 * Rotates exactly 30deg over uLoopT in [0,1) for a mathematically seamless loop.
 */
const GothicRoseWindow: React.FC<{
  cx: number;
  cy: number;
  dir: 1 | -1;
  drawP: number;
  t: number;
}> = ({ cx, cy, dir, drawP, t }) => {
  const petals = 12;
  const rotDeg = dir * t * (360 / petals); // 30 deg = exact 12-fold symmetry seamless loop!
  const colors = [
    "#a81c30", // ruby
    "#1e4fa3", // cobalt
    "#d4881e", // amber
    "#157a6e", // emerald
  ];

  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotDeg.toFixed(3)})`}>
      {/* Outer Gothic limestone tracery rings */}
      <circle r={308} fill="rgba(10, 8, 14, 0.45)" stroke="rgba(232,190,116,0.34)" strokeWidth={2.5} />
      <circle r={284} fill="none" stroke="rgba(232,190,116,0.22)" strokeWidth={1.4} />
      <circle r={176} fill="none" stroke="rgba(232,190,116,0.32)" strokeWidth={2} />
      <circle r={72} fill="rgba(20, 14, 24, 0.72)" stroke="rgba(244,206,130,0.52)" strokeWidth={2.2} />

      {/* 12 stained-glass lancet petals + trefoil oculi */}
      {Array.from({ length: petals }).map((_, i) => {
        const a = (i * 360) / petals;
        const glass = colors[i % colors.length];
        const shimmer = 0.48 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(TAU * t + i * 0.85), 2);
        const outerP = clamp01(drawP * 1.4 - i * 0.03);
        return (
          <g key={i} transform={`rotate(${a})`} opacity={outerP}>
            {/* Lancet stained-glass cell */}
            <path
              d="M 0 -80 C 20 -116, 26 -144, 0 -170 C -26 -144, -20 -116, 0 -80 Z"
              fill={glass}
              fillOpacity={shimmer * 0.72}
              stroke="#e8c37c"
              strokeWidth={1.5}
              strokeOpacity={0.62}
            />
            {/* Outer rose jewel petal */}
            <path
              d="M 0 -184 C 32 -214, 38 -254, 0 -278 C -38 -254, -32 -214, 0 -184 Z"
              fill={colors[(i + 2) % colors.length]}
              fillOpacity={shimmer * 0.55}
              stroke="#e8c37c"
              strokeWidth={1.4}
              strokeOpacity={0.5}
            />
            {/* Small glowing outer trefoil gem */}
            <circle
              cx={0}
              cy={-295}
              r={6.5}
              fill="#f8d88a"
              fillOpacity={shimmer * 0.65}
              stroke="#241c14"
              strokeWidth={1.2}
            />
            {/* Mullion spoke */}
            <line
              x1={0}
              y1={-72}
              x2={0}
              y2={-308}
              stroke="rgba(240, 206, 138, 0.25)"
              strokeWidth={1.2}
            />
          </g>
        );
      })}

      {/* Central cathedral star medallion */}
      <circle r={42} fill="#d6942a" fillOpacity={0.32 + 0.16 * Math.sin(TAU * t)} stroke="#f5d48a" strokeWidth={2} />
      <circle r={16} fill="#fff2cc" fillOpacity={0.78} />
    </g>
  );
};

/**
 * S17 — Cathedral Rose Window & Stained-Glass Prism (Worship / Holiness)
 * Showcases: two counter-rotating 12-fold procedural Gothic stained-glass rose
 * windows in the wings, custom WebGL2 cathedral prism beam shader, and
 * monumental gold-foil Cinzel worship typography.
 */
export const S17_CathedralRoseStainedGlass: React.FC = () => {
  const { frame, t } = useTimeline();
  const drawP = easeOutExpo(frame / 44);
  const archP = easeOutExpo((frame - 8) / 42);

  return (
    <AbsoluteFill style={{ background: "#0a080d", overflow: "hidden" }}>
      <ShaderStage fragmentShader={PRISM_BEAM_SHADER} />

      {/* Counter-rotating Gothic Rose Windows in left & right wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <GothicRoseWindow cx={124} cy={350} dir={1} drawP={drawP} t={t} />
        <GothicRoseWindow cx={1776} cy={350} dir={-1} drawP={drawP} t={t} />

        {/* Self-drawing pointed Gothic architectural arch accents framing SafeBox */}
        <DrawPath
          d="M 468 118 Q 950 54 1432 118"
          progress={archP}
          stroke="rgba(242, 206, 134, 0.52)"
          strokeWidth={1.8}
          spark
        />
        <DrawPath
          d="M 468 582 Q 950 646 1432 582"
          progress={archP}
          stroke="rgba(242, 206, 134, 0.52)"
          strokeWidth={1.8}
        />
      </svg>

      <ParticleWings
        count={85}
        color="252, 218, 148"
        wingsOnly
        maxRadius={6}
        opacity={0.5}
        seed={17}
      />

      <SafeBox>
        <MaskedLine delay={8} duration={24} distance={20}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.CINEMA}`,
              letterSpacing: 9,
              color: "#e6be74",
              marginBottom: 24,
            }}
          >
            ISAIAH 6:3 · SANCTUS
          </div>
        </MaskedLine>

        <MaskedLine delay={16} duration={36} distance={76}>
          <div
            style={{
              font: `700 88px/1.05 ${FONTS.CINEMA}`,
              letterSpacing: 10,
              paddingLeft: 10,
              textShadow: "0 14px 44px rgba(0, 0, 0, 0.78)",
            }}
          >
            <GoldFoilText>HOLY, HOLY, HOLY</GoldFoilText>
          </div>
        </MaskedLine>

        <div
          style={{
            width: 140 * easeOutExpo((frame - 32) / 30),
            height: 1.5,
            background: "linear-gradient(90deg, transparent, #f0c878, transparent)",
            margin: "28px 0 24px",
          }}
        />

        <MaskedLine delay={36} duration={30} distance={32}>
          <div
            style={{
              font: `500 42px/1.28 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#faf5eb",
              maxWidth: 840,
              textShadow: "0 6px 24px rgba(0,0,0,0.7)",
            }}
          >
            “The whole earth is full of His glory.”
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S18 — Architectural Blueprint & Covenant Chronicle Timeline
 * Showcases: Prussian-blue technical drafting vellum, precision wing rulers &
 * rotating drafting compass rose, and a self-drawing 4-Epoch Covenant Arc
 * (Creation -> Fall -> Redemption -> Restoration) highlighting Redemption.
 */
const EPOCHS = [
  { num: "01", title: "CREATION", sub: "Good & Whole", ref: "GEN 1–2", x: 120, y: 210, hero: false },
  { num: "02", title: "FALL", sub: "Fractured", ref: "GEN 3", x: 375, y: 260, hero: false },
  { num: "03", title: "REDEMPTION", sub: "The Cross", ref: "GOSPELS", x: 650, y: 175, hero: true },
  { num: "04", title: "RESTORATION", sub: "All Things New", ref: "REV 21", x: 906, y: 150, hero: false },
];

export const S18_BlueprintChronicleTimeline: React.FC = () => {
  const { frame, t, springIn } = useTimeline();
  const arcP = easeOutExpo((frame - 16) / 56);
  const compassRot = t * 360 * 0.25; // smooth subtle quarter-turn? Use full 360 for seamless loop!
  const seamlessCompass = Math.sin(TAU * t) * 18;

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 85% 95% at 50% 45%, #0d2b4e 0%, #07182d 70%, #040f1e 100%)",
        overflow: "hidden",
      }}
    >
      {/* Blueprint drafting grid, wing elevation rulers & compass rose */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <pattern id="bp-minor" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(135,206,235,0.08)" strokeWidth="1" />
          </pattern>
          <pattern id="bp-major" width="120" height="120" patternUnits="userSpaceOnUse">
            <rect width="120" height="120" fill="url(#bp-minor)" />
            <path d="M 120 0 L 0 0 0 120" fill="none" stroke="rgba(135,206,235,0.18)" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width={WALL_W} height={WALL_H} fill="url(#bp-major)" />

        {/* Left & Right SafeBox drafting margin lines */}
        <line x1={437} y1={32} x2={437} y2={668} stroke="rgba(135,206,235,0.22)" strokeDasharray="6 6" />
        <line x1={1463} y1={32} x2={1463} y2={668} stroke="rgba(135,206,235,0.22)" strokeDasharray="6 6" />

        {/* Wing vertical millimeter drafting rulers */}
        {Array.from({ length: 29 }).map((_, i) => {
          const y = 70 + i * 20;
          const major = i % 5 === 0;
          return (
            <g key={i} opacity={0.45}>
              <line x1={38} y1={y} x2={major ? 68 : 52} y2={y} stroke="#87ceeb" strokeWidth={major ? 1.5 : 1} />
              <line x1={1862} y1={y} x2={major ? 1832 : 1848} y2={y} stroke="#87ceeb" strokeWidth={major ? 1.5 : 1} />
            </g>
          );
        })}

        {/* Architectural drafting compass rose in left wing */}
        <g transform={`translate(228 350) rotate(${seamlessCompass.toFixed(2)})`} opacity={0.34}>
          <circle r={112} fill="none" stroke="#87ceeb" strokeWidth={1.2} strokeDasharray="4 6" />
          <circle r={74} fill="none" stroke="#f0c878" strokeWidth={1.2} />
          <line x1={-136} y1={0} x2={136} y2={0} stroke="#87ceeb" strokeWidth={1} />
          <line x1={0} y1={-136} x2={0} y2={136} stroke="#87ceeb" strokeWidth={1} />
          <polygon points="0,-96 10,-16 0,-28 -10,-16" fill="#f0c878" />
          <polygon points="0,96 10,16 0,28 -10,16" fill="#87ceeb" opacity={0.5} />
        </g>

        {/* Precision blueprint schematic arc in right wing */}
        <g transform={`translate(1672 350) rotate(${(-seamlessCompass * 0.8).toFixed(2)})`} opacity={0.32}>
          <circle r={116} fill="none" stroke="#87ceeb" strokeWidth={1.2} />
          <circle r={82} fill="none" stroke="#f0c878" strokeWidth={1.2} strokeDasharray="10 6" />
          <rect x={-58} y={-58} width={116} height={116} fill="none" stroke="#87ceeb" strokeWidth={1} />
          <line x1={-136} y1={0} x2={136} y2={0} stroke="#87ceeb" strokeWidth={1} />
          <line x1={0} y1={-136} x2={0} y2={136} stroke="#87ceeb" strokeWidth={1} />
        </g>

        {/* Subtle technical wing callout tags */}
        <text x={82} y={84} fill="rgba(135,206,235,0.55)" fontFamily={FONTS.MONO} fontSize={12} letterSpacing={3}>
          PLAN · REV 21:5
        </text>
        <text x={1652} y={626} fill="rgba(240,200,120,0.55)" fontFamily={FONTS.MONO} fontSize={12} letterSpacing={3}>
          SCALE · ETERNAL
        </text>
      </svg>

      <SafeBox style={{ justifyContent: "space-between", padding: "12px 0" }}>
        {/* Header */}
        <div style={{ textAlign: "center" }}>
          <MaskedLine delay={4} duration={22} distance={18}>
            <div
              style={{
                font: `600 15px/1 ${FONTS.MONO}`,
                letterSpacing: 5,
                color: "#87ceeb",
                marginBottom: 12,
              }}
            >
              COVENANT ARCHITECTURE · GENESIS TO REVELATION
            </div>
          </MaskedLine>
          <MaskedLine delay={10} duration={28} distance={42}>
            <div
              style={{
                font: `400 54px/1.1 ${FONTS.DISPLAY}`,
                color: "#f4f8fc",
              }}
            >
              Four Movements of <GoldFoilText>One Story</GoldFoilText>
            </div>
          </MaskedLine>
        </div>

        {/* Interactive 4-Epoch Covenant Arc Diagram */}
        <div style={{ position: "relative", width: 1026, height: 320 }}>
          <svg width={1026} height={320} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            {/* Baseline reference dashed rail */}
            <line
              x1={60}
              y1={288}
              x2={966}
              y2={288}
              stroke="rgba(135,206,235,0.22)"
              strokeDasharray="4 6"
            />
            {/* Covenant trajectory curve (Creation -> dip to Fall -> rise to Cross -> apex Restoration) */}
            <DrawPath
              d="M 120 155 C 210 155, 285 215, 375 215 C 475 215, 550 115, 650 115 C 745 115, 815 88, 906 88"
              progress={arcP}
              stroke="#f0c878"
              strokeWidth={3.2}
              spark
              sparkColor="#fff7df"
            />

            {/* Vertical dimension drop lines & nodes */}
            {EPOCHS.map((ep, idx) => {
              const nodeY = [155, 215, 115, 88][idx];
              const pop = springIn(18 + idx * 14, { damping: 14, stiffness: 140, mass: 0.75 });
              const pulse = ep.hero ? 1 + 0.14 * Math.sin(TAU * t * 2) : 1;
              return (
                <g key={ep.num} opacity={clamp01(pop)}>
                  <line
                    x1={ep.x}
                    y1={nodeY}
                    x2={ep.x}
                    y2={288}
                    stroke={ep.hero ? "rgba(240,200,120,0.65)" : "rgba(135,206,235,0.28)"}
                    strokeDasharray={ep.hero ? undefined : "3 5"}
                    strokeWidth={ep.hero ? 1.8 : 1.1}
                  />
                  {ep.hero && (
                    <circle
                      cx={ep.x}
                      cy={nodeY}
                      r={24 * pulse}
                      fill="rgba(240,200,120,0.16)"
                      stroke="rgba(240,200,120,0.6)"
                      strokeWidth={1.4}
                    />
                  )}
                  <circle
                    cx={ep.x}
                    cy={nodeY}
                    r={(ep.hero ? 11 : 7.5) * pop}
                    fill={ep.hero ? "#f0c878" : "#0b223f"}
                    stroke={ep.hero ? "#fff6dc" : "#87ceeb"}
                    strokeWidth={2.5}
                  />
                </g>
              );
            })}
          </svg>

          {/* Crisp HTML labels positioned cleanly with breathing room from curve & baseline */}
          {EPOCHS.map((ep, idx) => {
            const p = easeOutExpo((frame - (22 + idx * 14)) / 26);
            const cardTop = [180, 56, 146, 138][idx];
            return (
              <div
                key={ep.num}
                style={{
                  position: "absolute",
                  left: ep.x - 108,
                  top: cardTop,
                  width: 216,
                  padding: ep.hero ? "14px 16px" : "11px 12px",
                  borderRadius: 10,
                  background: ep.hero
                    ? "linear-gradient(145deg, rgba(240,200,120,0.20) 0%, rgba(12,34,62,0.88) 100%)"
                    : "rgba(7, 24, 45, 0.72)",
                  border: ep.hero
                    ? "1.5px solid rgba(240,200,120,0.72)"
                    : "1px solid rgba(135,206,235,0.25)",
                  boxShadow: ep.hero ? "0 14px 34px rgba(0,0,0,0.45)" : "none",
                  textAlign: "center",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 16}px)`,
                }}
              >
                <div
                  style={{
                    font: `600 12px/1 ${FONTS.MONO}`,
                    letterSpacing: 3,
                    color: ep.hero ? "#f7dc9c" : "#87ceeb",
                    marginBottom: 6,
                  }}
                >
                  {ep.num} · {ep.ref}
                </div>
                <div
                  style={{
                    font: `700 22px/1.1 ${FONTS.SANS}`,
                    color: ep.hero ? "#fffaf0" : "#e8f2fa",
                    letterSpacing: 1,
                    marginBottom: 4,
                  }}
                >
                  {ep.title}
                </div>
                <div
                  style={{
                    font: `500 18px/1.2 ${FONTS.EDITORIAL_ITALIC}`,
                    color: ep.hero ? "#f0c878" : "rgba(216, 232, 246, 0.78)",
                  }}
                >
                  {ep.sub}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer scripture anchor */}
        <MaskedLine delay={64} duration={24} distance={18}>
          <div
            style={{
              font: `500 22px/1.2 ${FONTS.EDITORIAL_ITALIC}`,
              color: "rgba(220, 236, 250, 0.85)",
              letterSpacing: 0.6,
            }}
          >
            “All things were created through Him and for Him.”{" "}
            <span style={{ font: `600 15px/1 ${FONTS.MONO}`, color: "#f0c878", marginLeft: 10 }}>
              COLOSSIANS 1:16
            </span>
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S19 — Scholarly Koine Greek Word Study Lexicon (ΧΑΡΙΣ / CHARIS)
 * Showcases: authentic GentiumPlus Greek typography, warm emerald-obsidian
 * study palette, burnished brass drafting lines, and staggered lexical layers.
 */
const LEXICAL_LAYERS = [
  {
    num: "01",
    label: "UNMERITED FAVOR",
    desc: "Kindness extended freely before we could ever earn or repay it.",
  },
  {
    num: "02",
    label: "EMPOWERING PRESENCE",
    desc: "God’s active strength made sufficient inside human weakness.",
  },
  {
    num: "03",
    label: "JOYFUL GIFT",
    desc: "Abundant delight poured out that awakens gratitude in return.",
  },
];

export const S19_GreekWordStudyLexicon: React.FC = () => {
  const { frame, t } = useTimeline();
  const dividerP = easeOutExpo((frame - 10) / 38);
  const glyphP = easeOutExpo((frame - 6) / 34);

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 80% 90% at 45% 42%, #122822 0%, #091512 68%, #050c0a 100%)",
        overflow: "hidden",
      }}
    >
      <OpticalGlow x={660} y={340} radius={460} color="214, 174, 96" intensity={0.22} />

      {/* Burnished brass scholarly manuscript wing borders */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <DrawPath
          d="M 206 90 L 206 610"
          progress={easeOutExpo(frame / 40)}
          stroke="rgba(218, 180, 104, 0.28)"
          strokeWidth={1.2}
        />
        <DrawPath
          d="M 222 130 L 222 570"
          progress={easeOutExpo((frame - 6) / 40)}
          stroke="rgba(218, 180, 104, 0.16)"
          strokeWidth={1}
        />
        <DrawPath
          d="M 1694 90 L 1694 610"
          progress={easeOutExpo(frame / 40)}
          stroke="rgba(218, 180, 104, 0.28)"
          strokeWidth={1.2}
        />
        <DrawPath
          d="M 1678 130 L 1678 570"
          progress={easeOutExpo((frame - 6) / 40)}
          stroke="rgba(218, 180, 104, 0.16)"
          strokeWidth={1}
        />
        {/* Giant watermark Greek letter Chi in left wing */}
        <text
          x={140}
          y={480}
          fill="rgba(218, 180, 104, 0.055)"
          fontFamily={FONTS.GREEK}
          fontSize={440}
          transform={`translate(0 ${(Math.sin(TAU * t) * 8).toFixed(1)})`}
        >
          Χ
        </text>
      </svg>

      <ParticleWings
        count={65}
        color="226, 192, 118"
        wingsOnly
        maxRadius={5}
        opacity={0.4}
        seed={19}
      />

      <SafeBox
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 36,
          textAlign: "left",
        }}
      >
        {/* Left: Monumental Greek Word & Phonetic Block */}
        <div
          style={{
            width: 440,
            flexShrink: 0,
            opacity: glyphP,
            transform: `translateY(${(1 - glyphP) * 20}px)`,
          }}
        >
          <div
            style={{
              font: `600 14px/1 ${FONTS.MONO}`,
              letterSpacing: 4,
              color: "#d9b56c",
              marginBottom: 18,
            }}
          >
            KOINE GREEK · STRONG’S G5485
          </div>

          <div
            style={{
              font: `700 108px/1 ${FONTS.GREEK}`,
              letterSpacing: 4,
              marginBottom: 14,
              textShadow: "0 12px 36px rgba(0, 0, 0, 0.55)",
            }}
          >
            <GoldFoilText>ΧΑΡΙΣ</GoldFoilText>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 24,
            }}
          >
            <span
              style={{
                font: `500 34px/1 ${FONTS.EDITORIAL_ITALIC}`,
                color: "#f2ece0",
              }}
            >
              chár-is
            </span>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: 6,
                border: "1px solid rgba(217, 181, 108, 0.38)",
                background: "rgba(217, 181, 108, 0.1)",
                font: `600 13px/1 ${FONTS.MONO}`,
                letterSpacing: 2,
                color: "#e6c884",
              }}
            >
              GRACE · NOUN
            </span>
          </div>

          <div
            style={{
              width: 240 * dividerP,
              height: 1.5,
              background: "linear-gradient(90deg, #d9b56c, transparent)",
              marginBottom: 18,
            }}
          />

          <div
            style={{
              font: `500 24px/1.4 ${FONTS.EDITORIAL_ITALIC}`,
              color: "rgba(232, 238, 232, 0.8)",
            }}
          >
            “For by grace you have been saved through faith.”
          </div>
          <div
            style={{
              font: `600 14px/1.4 ${FONTS.MONO}`,
              letterSpacing: 3.5,
              color: "#98b8aa",
              marginTop: 12,
              whiteSpace: "nowrap",
            }}
          >
            EPHESIANS 2:8 · 155× IN THE NT
          </div>
        </div>

        {/* Center vertical brass rule */}
        <svg width={8} height={460} style={{ flexShrink: 0 }}>
          <DrawPath
            d="M 4 0 L 4 460"
            progress={dividerP}
            stroke="rgba(217, 181, 108, 0.42)"
            strokeWidth={1.6}
          />
        </svg>

        {/* Right: 3 Staggered Lexical Nuances */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}>
          {LEXICAL_LAYERS.map((item, idx) => {
            const p = easeOutExpo((frame - (18 + idx * 18)) / 28);
            const bar = easeInOutCubic((frame - (24 + idx * 18)) / 22);
            return (
              <div
                key={item.num}
                style={{
                  position: "relative",
                  padding: "20px 24px",
                  borderRadius: 12,
                  background:
                    "linear-gradient(135deg, rgba(255,250,238,0.065) 0%, rgba(14,32,26,0.55) 100%)",
                  border: "1px solid rgba(217, 181, 108, 0.22)",
                  opacity: p,
                  transform: `translateX(${(1 - p) * 26}px)`,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 14,
                    bottom: 14,
                    width: 3,
                    borderRadius: 2,
                    background: "#e2bc6b",
                    transform: `scaleY(${bar})`,
                    transformOrigin: "top center",
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 6,
                  }}
                >
                  <span style={{ font: `600 14px/1 ${FONTS.MONO}`, color: "#d9b56c" }}>
                    {item.num}
                  </span>
                  <span
                    style={{
                      font: `700 20px/1 ${FONTS.SANS}`,
                      letterSpacing: 1.8,
                      color: "#f9f5eb",
                    }}
                  >
                    {item.label}
                  </span>
                </div>
                <div
                  style={{
                    font: `400 20px/1.4 ${FONTS.SANS}`,
                    color: "rgba(224, 232, 228, 0.78)",
                  }}
                >
                  {item.desc}
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * Generates an organic multi-segment jagged ceramic fracture path using deterministic noise.
 */
function buildCrackPath(
  pts: [number, number][],
  seed: string,
  amp = 10
): string {
  const dense: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const steps = 14;
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const envelope = Math.sin(f * Math.PI);
      const nx = noise2D(`${seed}-x`, i * 3.1 + f * 4.5, 0.4) * amp * envelope;
      const ny = noise2D(`${seed}-y`, i * 3.1 + f * 4.5, 1.7) * amp * envelope;
      dense.push([x0 + (x1 - x0) * f + nx, y0 + (y1 - y0) * f + ny]);
    }
  }
  dense.push(pts[pts.length - 1]);
  return `M ${dense.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")}`;
}

const KINTSUGI_CRACKS = [
  // Left wing branching fracture network
  {
    d: buildCrackPath(
      [
        [-20, 120],
        [135, 225],
        [248, 340],
        [375, 420],
        [432, 540],
        [340, 720],
      ],
      "kL1",
      13
    ),
    delay: 6,
    dur: 62,
    width: 4.5,
  },
  {
    d: buildCrackPath(
      [
        [135, 225],
        [258, 145],
        [410, 62],
        [485, -10],
      ],
      "kL2",
      9
    ),
    delay: 22,
    dur: 46,
    width: 3,
  },
  {
    d: buildCrackPath(
      [
        [248, 340],
        [120, 468],
        [-20, 560],
      ],
      "kL3",
      11
    ),
    delay: 30,
    dur: 42,
    width: 2.6,
  },
  // Right wing branching fracture network
  {
    d: buildCrackPath(
      [
        [1920, 580],
        [1760, 465],
        [1635, 355],
        [1510, 260],
        [1470, 130],
        [1560, -20],
      ],
      "kR1",
      13
    ),
    delay: 10,
    dur: 62,
    width: 4.5,
  },
  {
    d: buildCrackPath(
      [
        [1635, 355],
        [1785, 240],
        [1920, 165],
      ],
      "kR2",
      10
    ),
    delay: 28,
    dur: 44,
    width: 2.8,
  },
  {
    d: buildCrackPath(
      [
        [1510, 260],
        [1615, 515],
        [1520, 720],
      ],
      "kR3",
      11
    ),
    delay: 36,
    dur: 46,
    width: 2.6,
  },
];

/**
 * S20 — Japanese Kintsugi Molten Gold Healing Slide (Psalm 147:3)
 * Showcases: matte volcanic stoneware ceramic surface with procedural branching
 * fractures that dynamically fill with flowing molten 24k gold seams and glowing
 * tips, paired with Tegaki gold calligraphy and quiet restorative typography.
 */
export const S20_KintsugiGoldVeins: React.FC = () => {
  const { frame, t } = useTimeline();
  const shimmer = 0.82 + 0.18 * Math.sin(TAU * t * 2);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 75% 85% at 50% 50%, #1b1917 0%, #11100e 65%, #090807 100%)",
        overflow: "hidden",
      }}
    >
      {/* Subtle ceramic matte stoneware texture */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id="moltenGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff2be" />
            <stop offset="35%" stopColor="#e8b84b" />
            <stop offset="70%" stopColor="#b87e1e" />
            <stop offset="100%" stopColor="#f9df8e" />
          </linearGradient>
        </defs>

        {/* Recessed dark ceramic fracture channels (always subtly visible before gold pours in) */}
        {KINTSUGI_CRACKS.map((c, idx) => (
          <path
            key={`base-${idx}`}
            d={c.d}
            fill="none"
            stroke="#040404"
            strokeWidth={c.width + 3}
            strokeLinecap="round"
            opacity={0.85}
          />
        ))}

        {/* Flowing molten 24k gold filling every fracture seam */}
        {KINTSUGI_CRACKS.map((c, idx) => {
          const p = easeOutCubic((frame - c.delay) / c.dur);
          return (
            <g key={`gold-${idx}`}>
              {/* Warm outer molten glow */}
              <DrawPath
                d={c.d}
                progress={p}
                stroke="#e89c28"
                strokeWidth={c.width + 8}
                opacity={0.22 * shimmer}
              />
              {/* Core hammered 24k gold lacquer */}
              <DrawPath
                d={c.d}
                progress={p}
                stroke="url(#moltenGold)"
                strokeWidth={c.width}
                opacity={0.96}
                spark
                sparkColor="#fff7d6"
              />
            </g>
          );
        })}
      </svg>

      <OpticalGlow x={950} y={350} radius={520} color="232, 168, 62" intensity={0.16} />

      <SafeBox style={{ padding: "0 36px" }}>
        <CalligraphyWrite
          text="Beauty from Ashes"
          size={84}
          delay={12}
          duration={52}
          variant="gold"
          style={{ marginBottom: 14 }}
        />

        <MaskedLine delay={26} duration={30} distance={48}>
          <div
            style={{
              font: `500 56px/1.24 ${FONTS.EDITORIAL}`,
              color: "#f5f0e6",
              maxWidth: 920,
            }}
          >
            He heals the brokenhearted
          </div>
        </MaskedLine>

        <MaskedLine delay={36} duration={32} distance={48}>
          <div
            style={{
              font: `500 56px/1.24 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#f5f0e6",
            }}
          >
            and <GoldFoilText>binds up their wounds.</GoldFoilText>
          </div>
        </MaskedLine>

        <div
          style={{
            marginTop: 32,
            display: "flex",
            alignItems: "center",
            gap: 18,
            opacity: easeOutCubic((frame - 48) / 24),
          }}
        >
          <div style={{ width: 68, height: 1.5, background: "linear-gradient(90deg, transparent, #e4b454)" }} />
          <span
            style={{
              font: `600 18px/1 ${FONTS.CINEMA}`,
              letterSpacing: 7,
              color: "#e6be72",
            }}
          >
            PSALM 147:3
          </span>
          <div style={{ width: 68, height: 1.5, background: "linear-gradient(90deg, #e4b454, transparent)" }} />
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
