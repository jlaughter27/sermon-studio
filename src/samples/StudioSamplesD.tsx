import React, { useEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { noise2D } from "@remotion/noise";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
} from "../core/Materials";
import { ShaderStage } from "../core/WebGLStage";
import {
  LIQUID_MARBLE_SHADER,
  STAGE_WASH_SHADER,
  TOPO_CONTOUR_SHADER,
} from "../core/ShadersNext";
import {
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeOutCubic,
  easeOutExpo,
  pr,
  useTimeline,
} from "../core/constants";

/**
 * Deterministic Canvas2D astronomical starfield with subtle colour-temperature
 * variation (blue-white Rigel to warm amber Aldebaran).
 */
const CelestialStarfield: React.FC<{ count?: number }> = ({ count = 240 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { t } = useTimeline();

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    for (let i = 0; i < count; i++) {
      const x = pr(i * 19 + 3) * WALL_W;
      const y = pr(i * 19 + 7) * WALL_H;
      const size = 0.6 + Math.pow(pr(i * 19 + 11), 3.0) * 2.5;
      const ph = pr(i * 19 + 13) * TAU;
      const freq = 1 + (i % 3);
      const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * t * freq + ph), 2);
      const warm = pr(i * 19 + 17) > 0.65;
      const col = warm ? `rgba(255, 224, 168, ${twinkle * 0.85})` : `rgba(205, 228, 255, ${twinkle * 0.82})`;

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, TAU);
      ctx.fill();

      if (size > 2.2) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, size * 4.5);
        g.addColorStop(0, warm ? `rgba(255, 224, 168, ${twinkle * 0.45})` : `rgba(195, 225, 255, ${twinkle * 0.4})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, size * 4.5, 0, TAU);
        ctx.fill();
      }
    }
  }, [count, t]);

  return (
    <canvas
      ref={ref}
      width={WALL_W}
      height={WALL_H}
      style={{ position: "absolute", inset: 0, width: WALL_W, height: WALL_H, pointerEvents: "none" }}
    />
  );
};

/**
 * S21 — Kinetic Brass Astrolabe & Star-Chart Constellations (Psalm 19:1)
 * Showcases: 240-star astronomical Canvas2D field, self-drawing constellations
 * in the 437px wings, and a precision rotating brass armillary astrolabe with
 * graduated degree ticks and harmonically orbiting star medallions.
 */
const CONSTELLATION_L: [number, number][] = [
  [88, 175],
  [172, 238],
  [268, 206],
  [332, 314],
  [214, 412],
  [118, 496],
  [292, 542],
];
const CONSTELLATION_R: [number, number][] = [
  [1808, 162],
  [1710, 245],
  [1602, 212],
  [1556, 336],
  [1678, 424],
  [1786, 510],
  [1614, 558],
];

export const S21_CelestialAstrolabePsalms: React.FC = () => {
  const { frame, t } = useTimeline();
  const drawP = easeOutExpo((frame - 6) / 48);
  const ringRotA = t * 360 * (1 / 12); // 30 deg seamless with 12-tick dial
  const ringRotB = -t * 360 * (1 / 6); // 60 deg seamless with 6-fold ring
  const orbAngle = TAU * t;

  const toPath = (pts: [number, number][]) =>
    `M ${pts.map(([x, y]) => `${x} ${y}`).join(" L ")}`;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 75% 88% at 50% 48%, #0f1836 0%, #070c1e 65%, #04060f 100%)",
        overflow: "hidden",
      }}
    >
      <CelestialStarfield count={260} />

      <OpticalGlow x={950} y={350} radius={500} color="232, 186, 102" intensity={0.18} />

      {/* Precision Brass Astrolabe + Wing Constellations */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Central Precision Armillary Astrolabe behind SafeBox */}
        <g transform="translate(950 350)" opacity={0.58 * easeOutCubic(frame / 28)}>
          {/* Outer graduated brass degree ring */}
          <g transform={`rotate(${ringRotA.toFixed(3)})`}>
            <circle r={308} fill="none" stroke="#e4bc72" strokeWidth={1.6} opacity={0.75} />
            <circle r={292} fill="none" stroke="#e4bc72" strokeWidth={0.9} opacity={0.45} />
            {Array.from({ length: 72 }).map((_, i) => {
              const a = (i * 5 * Math.PI) / 180;
              const major = i % 6 === 0;
              const r1 = major ? 286 : 294;
              const r2 = 308;
              return (
                <line
                  key={i}
                  x1={Math.cos(a) * r1}
                  y1={Math.sin(a) * r1}
                  x2={Math.cos(a) * r2}
                  y2={Math.sin(a) * r2}
                  stroke="#f0cb82"
                  strokeWidth={major ? 1.8 : 0.9}
                  opacity={major ? 0.85 : 0.45}
                />
              );
            })}
          </g>

          {/* Tilted ecliptic ellipses */}
          <g transform={`rotate(${(24 + ringRotB * 0.25).toFixed(2)})`}>
            <ellipse rx={360} ry={138} fill="none" stroke="#8eb8eb" strokeWidth={1.2} strokeDasharray="6 8" opacity={0.55} />
          </g>
          <g transform={`rotate(${(-24 - ringRotB * 0.25).toFixed(2)})`}>
            <ellipse rx={360} ry={138} fill="none" stroke="#e4bc72" strokeWidth={1.3} opacity={0.55} />
          </g>

          {/* Orbiting golden celestial node on outer ring */}
          <circle
            cx={Math.cos(orbAngle) * 308}
            cy={Math.sin(orbAngle) * 308}
            r={6.5}
            fill="#fff3cf"
            stroke="#e4b454"
            strokeWidth={2}
          />
          <circle
            cx={Math.cos(orbAngle + Math.PI) * 308}
            cy={Math.sin(orbAngle + Math.PI) * 308}
            r={4.5}
            fill="#9ec8ff"
          />
        </g>

        {/* Left & Right Wing Constellations */}
        <DrawPath
          d={toPath(CONSTELLATION_L)}
          progress={drawP}
          stroke="rgba(170, 206, 255, 0.48)"
          strokeWidth={1.4}
          spark
          sparkColor="#fff6d8"
        />
        <DrawPath
          d={toPath(CONSTELLATION_R)}
          progress={drawP}
          stroke="rgba(170, 206, 255, 0.48)"
          strokeWidth={1.4}
          spark
          sparkColor="#fff6d8"
        />
        {[...CONSTELLATION_L, ...CONSTELLATION_R].map(([x, y], i) => {
          const op = clamp01(drawP * 1.4 - (i % 7) * 0.08);
          const pulse = 1 + 0.2 * Math.sin(TAU * t * 2 + i);
          return (
            <g key={i} opacity={op}>
              <circle cx={x} cy={y} r={8 * pulse} fill="rgba(244, 212, 140, 0.2)" />
              <circle cx={x} cy={y} r={3.2} fill="#fff7df" />
            </g>
          );
        })}
      </svg>

      {/* Darkened inner sanctuary halo so text pops cleanly over brass rings */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 38% 54% at 50% 50%, rgba(6, 10, 24, 0.62) 0%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox>
        <MaskedLine delay={6} duration={24} distance={20}>
          <div
            style={{
              font: `600 16px/1 ${FONTS.MONO}`,
              letterSpacing: 6,
              color: "#9bc2f2",
              marginBottom: 22,
            }}
          >
            PSALM 19:1 · CELESTIAL WITNESS
          </div>
        </MaskedLine>

        <MaskedLine delay={14} duration={34} distance={64}>
          <div
            style={{
              font: `700 78px/1.08 ${FONTS.CINEMA}`,
              letterSpacing: 7,
              paddingLeft: 7,
              textShadow: "0 12px 36px rgba(0,0,0,0.75)",
            }}
          >
            <GoldFoilText>THE HEAVENS</GoldFoilText>
          </div>
        </MaskedLine>

        <MaskedLine delay={22} duration={34} distance={64}>
          <div
            style={{
              font: `700 78px/1.08 ${FONTS.CINEMA}`,
              letterSpacing: 7,
              paddingLeft: 7,
              color: "#f8f4ea",
              textShadow: "0 12px 36px rgba(0,0,0,0.75)",
            }}
          >
            DECLARE
          </div>
        </MaskedLine>

        <div
          style={{
            width: 148 * easeOutExpo((frame - 34) / 30),
            height: 1.5,
            background: "linear-gradient(90deg, transparent, #e8c274, transparent)",
            margin: "24px 0 22px",
          }}
        />

        <MaskedLine delay={38} duration={30} distance={28}>
          <div
            style={{
              font: `500 36px/1.36 ${FONTS.EDITORIAL_ITALIC}`,
              color: "rgba(238, 242, 250, 0.92)",
              maxWidth: 820,
            }}
          >
            the glory of God;
            <br />
            the skies proclaim the work of His hands.
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S22 — Liquid Carrara Alabaster & Molten Gold-Leaf Marble (Light-Mode Series Opener)
 * Showcases: 6-octave domain-warped liquid marble WebGL2 shader with shimmering
 * gold fissures, architectural obsidian gallery framing, and museum-grade light-mode
 * typographic hierarchy.
 */
export const S22_LiquidMarbleSermonSeries: React.FC = () => {
  const { frame } = useTimeline();
  const frameP = easeOutExpo((frame - 4) / 42);
  const ruleP = easeOutExpo((frame - 26) / 30);

  return (
    <AbsoluteFill style={{ background: "#f5f1e9", overflow: "hidden" }}>
      <ShaderStage fragmentShader={LIQUID_MARBLE_SHADER} />

      {/* Architectural gallery framing lines in deep obsidian & antique gold */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <DrawPath
          d="M 437 78 L 1463 78"
          progress={frameP}
          stroke="rgba(34, 30, 26, 0.24)"
          strokeWidth={1.2}
        />
        <DrawPath
          d="M 1463 622 L 437 622"
          progress={frameP}
          stroke="rgba(34, 30, 26, 0.24)"
          strokeWidth={1.2}
        />
        {/* Delicate vertical gallery index lines in wings */}
        <DrawPath
          d="M 380 120 L 380 580"
          progress={easeOutExpo((frame - 12) / 36)}
          stroke="rgba(182, 134, 42, 0.42)"
          strokeWidth={1.4}
        />
        <DrawPath
          d="M 1520 580 L 1520 120"
          progress={easeOutExpo((frame - 12) / 36)}
          stroke="rgba(182, 134, 42, 0.42)"
          strokeWidth={1.4}
        />
      </svg>

      <SafeBox style={{ padding: "0 28px" }}>
        <MaskedLine delay={6} duration={24} distance={18}>
          <div
            style={{
              font: `600 16px/1 ${FONTS.MONO}`,
              letterSpacing: 6,
              color: "#8e6620",
              marginBottom: 24,
            }}
          >
            SPRING TEACHING SERIES · MATTHEW 5–7
          </div>
        </MaskedLine>

        <MaskedLine delay={14} duration={34} distance={70}>
          <div
            style={{
              font: `400 84px/1.05 ${FONTS.DISPLAY}`,
              color: "#1b1815",
              letterSpacing: -1.5,
            }}
          >
            The Sermon
          </div>
        </MaskedLine>

        <MaskedLine delay={22} duration={34} distance={70}>
          <div
            style={{
              font: `400 84px/1.05 ${FONTS.DISPLAY}`,
              color: "#1b1815",
              letterSpacing: -1.5,
            }}
          >
            on the{" "}
            <span
              style={{
                color: "#9a6c1c",
                fontFamily: FONTS.EDITORIAL_ITALIC,
                fontWeight: 600,
                fontSize: 94,
              }}
            >
              Mount
            </span>
          </div>
        </MaskedLine>

        <div
          style={{
            width: 160 * ruleP,
            height: 2,
            background: "linear-gradient(90deg, transparent, #b8882c, transparent)",
            margin: "28px 0 22px",
          }}
        />

        <MaskedLine delay={34} duration={28} distance={26}>
          <div
            style={{
              font: `500 34px/1.28 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#3d362e",
              letterSpacing: 0.4,
            }}
          >
            Citizenship in an Upside-Down Kingdom.
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S23 — Kinetic Diagonal Paradox Split ("HOLD ON" vs "LET GO")
 * Showcases: bold Swiss-Editorial crimson/bone diagonal razor split,
 * opposing kinetic typography reveal, wing directional chevrons, and floating
 * obsidian scripture badge straddling the seam.
 */
export const S23_SplitParadoxKinetic: React.FC = () => {
  const { frame, t, springIn } = useTimeline();
  const sliceP = easeOutExpo(frame / 34);
  const seamTop = 994 - (1 - sliceP) * 960;
  const seamBot = 906 - (1 - sliceP) * 960;
  const badgePop = springIn(36, { damping: 15, stiffness: 140, mass: 0.8 });

  const rightPoly = `M ${seamTop.toFixed(1)} 0 L ${WALL_W} 0 L ${WALL_W} ${WALL_H} L ${seamBot.toFixed(1)} ${WALL_H} Z`;
  const seamLine = `M ${seamTop.toFixed(1)} 0 L ${seamBot.toFixed(1)} ${WALL_H}`;

  return (
    <AbsoluteFill style={{ background: "#8a1c17", overflow: "hidden" }}>
      {/* Subtle architectural diagonal cloth texture on left crimson side */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <pattern id="crimson-diag" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="18" stroke="rgba(255,230,210,0.06)" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width={WALL_W} height={WALL_H} fill="url(#crimson-diag)" />

        {/* Right Alabaster Bone Panel slicing across with diagonal seam */}
        <path d={rightPoly} fill="#f4eee2" />
        {/* Warm gold razor seam line */}
        <path d={seamLine} fill="none" stroke="#e4b350" strokeWidth={4} opacity={0.92} />

        {/* Subtle kinetic directional chevrons drifting in left & right wings */}
        {[0, 1, 2].map((idx) => {
          const shift = ((t + idx / 3) % 1) * 90;
          const op = Math.sin(((t + idx / 3) % 1) * Math.PI) * 0.22;
          return (
            <g key={idx} opacity={op}>
              <path
                d={`M ${240 - shift} 280 L ${180 - shift} 350 L ${240 - shift} 420`}
                fill="none"
                stroke="#fff2e2"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={`M ${1660 + shift} 280 L ${1720 + shift} 350 L ${1660 + shift} 420`}
                fill="none"
                stroke="#8a1c17"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </svg>

      <SafeBox
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 14px",
        }}
      >
        {/* Left: Crimson Side ("THE WORLD SAYS / HOLD ON") */}
        <div
          style={{
            width: 455,
            textAlign: "right",
            paddingRight: 28,
            paddingBottom: 42,
          }}
        >
          <MaskedLine delay={12} duration={24} distance={20}>
            <div
              style={{
                font: `600 15px/1 ${FONTS.MONO}`,
                letterSpacing: 4,
                color: "rgba(255, 224, 198, 0.8)",
                marginBottom: 16,
              }}
            >
              THE WORLD SAYS
            </div>
          </MaskedLine>

          <MaskedLine delay={18} duration={30} distance={64}>
            <div
              style={{
                font: `800 76px/0.98 ${FONTS.SANS}`,
                letterSpacing: -2,
                color: "#fff8f0",
                marginBottom: 16,
              }}
            >
              HOLD ON
            </div>
          </MaskedLine>

          <MaskedLine delay={28} duration={26} distance={24}>
            <div
              style={{
                font: `500 28px/1.3 ${FONTS.EDITORIAL_ITALIC}`,
                color: "rgba(255, 234, 218, 0.88)",
              }}
            >
              Protect your comfort, guard your control, keep your life.
            </div>
          </MaskedLine>
        </div>

        {/* Right: Bone Alabaster Side ("JESUS SAYS / LET GO") */}
        <div
          style={{
            width: 455,
            textAlign: "left",
            paddingLeft: 28,
            paddingBottom: 42,
          }}
        >
          <MaskedLine delay={16} duration={24} distance={20}>
            <div
              style={{
                font: `600 15px/1 ${FONTS.MONO}`,
                letterSpacing: 4,
                color: "#8a1c17",
                marginBottom: 16,
              }}
            >
              JESUS SAYS
            </div>
          </MaskedLine>

          <MaskedLine delay={22} duration={30} distance={64}>
            <div
              style={{
                font: `800 76px/0.98 ${FONTS.SANS}`,
                letterSpacing: -2,
                color: "#181512",
                marginBottom: 16,
              }}
            >
              LET GO
            </div>
          </MaskedLine>

          <MaskedLine delay={32} duration={26} distance={24}>
            <div
              style={{
                font: `500 28px/1.3 ${FONTS.EDITORIAL_ITALIC}`,
                color: "#433830",
              }}
            >
              Whoever loses his life for My sake will truly find it.
            </div>
          </MaskedLine>
        </div>
      </SafeBox>

      {/* Centered floating obsidian scripture pill straddling the diagonal seam */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 94,
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            padding: "13px 32px",
            borderRadius: 999,
            background: "#141110",
            border: "1.5px solid #e4b350",
            boxShadow: "0 14px 36px rgba(0, 0, 0, 0.42)",
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            opacity: clamp01(badgePop),
            transform: `scale(${0.86 + 0.14 * badgePop})`,
          }}
        >
          <span
            style={{
              font: `600 15px/1 ${FONTS.MONO}`,
              letterSpacing: 4,
              color: "#f2cc7c",
            }}
          >
            THE KINGDOM PARADOX
          </span>
          <span style={{ color: "rgba(255,255,255,0.3)" }}>·</span>
          <span
            style={{
              font: `600 16px/1 ${FONTS.CINEMA}`,
              letterSpacing: 4,
              color: "#fff8ee",
            }}
          >
            MATTHEW 16:25
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * S24 — Procedural Topographic Elevation Contour Map (Psalm 121:1–2)
 * Showcases: bespoke anti-aliased WebGL2 fwidth() topographic contour isoline
 * shader with sunlit elevation wave, cartographic coordinate markings in the
 * wings, self-drawing summit emblem, and calm alpine serif typography.
 */
export const S24_TopographicMountainAscent: React.FC = () => {
  const { frame } = useTimeline();
  const peakP = easeOutExpo((frame - 10) / 42);

  return (
    <AbsoluteFill style={{ background: "#0d1412", overflow: "hidden" }}>
      <ShaderStage fragmentShader={TOPO_CONTOUR_SHADER} />

      {/* Cartographic coordinate markings strictly in the wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <text x={54} y={92} fill="rgba(232,190,114,0.62)" fontFamily={FONTS.MONO} fontSize={13} letterSpacing={3}>
          31°46′N · 35°14′E
        </text>
        <text x={54} y={624} fill="rgba(166,204,188,0.52)" fontFamily={FONTS.MONO} fontSize={12} letterSpacing={3}>
          SONG OF ASCENTS · CONTOUR 40M
        </text>
        <text x={1650} y={92} fill="rgba(232,190,114,0.62)" fontFamily={FONTS.MONO} fontSize={13} letterSpacing={3}>
          ELEV. 2,540 FT
        </text>
        <text x={1668} y={624} fill="rgba(166,204,188,0.52)" fontFamily={FONTS.MONO} fontSize={12} letterSpacing={3}>
          MOUNT ZION
        </text>
      </svg>

      {/* Soft alpine dark cushion in center for crystal legibility */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 44% 66% at 50% 50%, rgba(10, 18, 16, 0.72) 0%, rgba(10, 18, 16, 0.18) 72%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox style={{ padding: "0 28px" }}>
        {/* Self-drawing minimalist alpine summit emblem */}
        <svg width={180} height={58} style={{ marginBottom: 14, overflow: "visible" }}>
          <DrawPath
            d="M 10 50 L 58 14 L 84 36 L 116 6 L 170 50"
            progress={peakP}
            stroke="#e9c171"
            strokeWidth={2.4}
            spark
            sparkColor="#fff6dc"
          />
          <DrawPath
            d="M 10 50 L 170 50"
            progress={easeOutExpo((frame - 22) / 28)}
            stroke="rgba(166, 204, 188, 0.45)"
            strokeWidth={1.2}
          />
        </svg>

        <MaskedLine delay={8} duration={24} distance={18}>
          <div
            style={{
              font: `600 16px/1 ${FONTS.MONO}`,
              letterSpacing: 6,
              color: "#a7cdb9",
              marginBottom: 18,
            }}
          >
            PSALM 121:1–2 · A SONG OF ASCENTS
          </div>
        </MaskedLine>

        <MaskedLine delay={16} duration={30} distance={54}>
          <div
            style={{
              font: `400 58px/1.18 ${FONTS.DISPLAY}`,
              color: "#f6f8f4",
              marginBottom: 12,
            }}
          >
            I lift up my eyes to the hills.
          </div>
        </MaskedLine>

        <MaskedLine delay={28} duration={32} distance={44}>
          <div
            style={{
              font: `500 44px/1.32 ${FONTS.EDITORIAL_ITALIC}`,
              maxWidth: 920,
            }}
          >
            <GoldFoilText>
              My help comes from the Lord,
              <br />
              Maker of heaven and earth.
            </GoldFoilText>
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S25 — Broadcast Worship Countdown & Symmetrical 64-Bar Harmonic Wave Visualizer
 * Showcases: volumetric WebGL2 stage wash synced to an exact 15-beat pulse,
 * 64-bar procedural symmetrical harmonic audio equalizer in the 437px wings,
 * precision SVG radial countdown arc, and live ticking tabular-nums broadcast clock.
 */
export const S25_SundayCountdownBroadcast: React.FC = () => {
  const { frame, fps, durationInFrames, t } = useTimeline();

  // Live 10-second broadcast countdown (00:10 -> 00:00) + smooth radial sweep
  const remainingSec = Math.max(0, Math.ceil((durationInFrames - frame) / fps));
  const displayClock = `00:${String(remainingSec).padStart(2, "0")}`;
  const ringRemaining = clamp01(1 - frame / durationInFrames);
  const ringR = 152;
  const circ = 2 * Math.PI * ringR;
  const dashOffset = circ * (1 - ringRemaining);

  // Seamless 15-beat pulse across 10s (90 BPM exact integer harmonic)
  const beat = Math.pow(0.5 + 0.5 * Math.sin(TAU * t * 15), 3);

  const barCount = 32; // 32 per wing = 64 symmetrical harmonic bars

  return (
    <AbsoluteFill style={{ background: "#070a13", overflow: "hidden" }}>
      <ShaderStage fragmentShader={STAGE_WASH_SHADER} />

      {/* Symmetrical 64-bar procedural harmonic audio-wave equalizer in both wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id="eqGoldBlue" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f8dc94" />
            <stop offset="50%" stopColor="#6eb4ff" />
            <stop offset="100%" stopColor="#f8dc94" />
          </linearGradient>
        </defs>

        {Array.from({ length: barCount }).map((_, i) => {
          const norm = i / (barCount - 1); // 0 outer edge -> 1 near SafeBox
          const env = Math.sin(norm * Math.PI); // taper gracefully at edges
          const wave =
            0.5 +
            0.35 * Math.sin(TAU * t * 3 + i * 0.42) +
            0.15 * noise2D(`eq-${i}`, Math.cos(TAU * t) * 1.4, Math.sin(TAU * t) * 1.4);
          const h = 24 + (235 * env + 95 * beat * env) * clamp01(wave);
          const w = 6.5;
          const xL = 28 + i * 12.4;
          const xR = WALL_W - 28 - w - i * 12.4;
          const y = 350 - h / 2;
          const op = 0.28 + 0.68 * env;

          return (
            <g key={i} opacity={op}>
              <rect x={xL} y={y} width={w} height={h} rx={3} fill="url(#eqGoldBlue)" />
              <rect x={xR} y={y} width={w} height={h} rx={3} fill="url(#eqGoldBlue)" />
            </g>
          );
        })}
      </svg>

      <SafeBox style={{ justifyContent: "space-between", padding: "6px 0" }}>
        {/* Top Broadcast Pill */}
        <MaskedLine delay={2} duration={22} distance={16}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 12,
              padding: "9px 22px",
              borderRadius: 999,
              background: "rgba(255, 255, 255, 0.07)",
              border: "1px solid rgba(242, 206, 134, 0.34)",
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                background: "#f4cc74",
                boxShadow: `0 0 ${8 + beat * 10}px #f4cc74`,
              }}
            />
            <span
              style={{
                font: `600 15px/1 ${FONTS.MONO}`,
                letterSpacing: 4,
                color: "#f4d898",
              }}
            >
              WELCOME HOME · SUNDAY GATHERING
            </span>
          </div>
        </MaskedLine>

        {/* Center Precision Radial Countdown Clock */}
        <div
          style={{
            position: "relative",
            width: 344,
            height: 344,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <OpticalGlow
            x={172}
            y={172}
            radius={210}
            color="244, 198, 112"
            intensity={0.22 + 0.1 * beat}
          />

          <svg
            width={344}
            height={344}
            style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}
          >
            {/* Outer subtle tick track */}
            <circle
              cx={172}
              cy={172}
              r={164}
              fill="none"
              stroke="rgba(160, 200, 255, 0.18)"
              strokeWidth={1.5}
              strokeDasharray="2 10"
            />
            {/* Main track */}
            <circle
              cx={172}
              cy={172}
              r={ringR}
              fill="rgba(8, 14, 28, 0.65)"
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth={6}
            />
            {/* Live sweeping radial countdown progress ring */}
            <circle
              cx={172}
              cy={172}
              r={ringR}
              fill="none"
              stroke="#f2c972"
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          </svg>

          <div
            style={{
              position: "relative",
              font: `600 14px/1 ${FONTS.MONO}`,
              letterSpacing: 4,
              color: "#9bc4f4",
              marginBottom: 8,
            }}
          >
            WORSHIP BEGINS IN
          </div>

          <div
            style={{
              position: "relative",
              font: `800 92px/1 ${FONTS.SANS}`,
              letterSpacing: -3,
              fontVariantNumeric: "tabular-nums",
              color: "#fbfaf6",
              textShadow: "0 8px 30px rgba(0, 0, 0, 0.65)",
            }}
          >
            {displayClock}
          </div>
        </div>

        {/* Bottom Broadcast Status Bar */}
        <MaskedLine delay={12} duration={24} distance={18}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 22,
              font: `600 15px/1 ${FONTS.MONO}`,
              letterSpacing: 3.5,
              color: "rgba(222, 232, 248, 0.78)",
            }}
          >
            <span>GRAB COFFEE</span>
            <span style={{ color: "#e6be6c" }}>·</span>
            <span>FIND YOUR SEAT</span>
            <span style={{ color: "#e6be6c" }}>·</span>
            <span style={{ color: "#f6dca0" }}>PREPARE YOUR HEART</span>
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};
