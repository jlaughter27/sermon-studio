import React from "react";
import { AbsoluteFill, Easing, interpolate, staticFile } from "remotion";
import { noise2D } from "@remotion/noise";
import { evolvePath } from "@remotion/paths";
import { GoldFoilText } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import {
  FPS,
  SAMPLE_FRAMES,
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeOutCubic,
  easeOutExpo,
  pr,
  useTimeline,
} from "../../core/constants";
import { BaselineGlide, KerningSettle } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #31 · MAP-31-Daniel-Four-Empire-Stratigraphy
// Daniel 2:31–45 ("A Kingdom That Shall Never Be Destroyed")
// Multi-metal geological stratigraphy across the lower horizon & outer wings
// (0–1.7s): 4 tilted tectonic/metallic strata bands shear horizontally into
// registration (Babylon Gold with gold-foil.jpg + Ishtar Lapis #1A3D70 glaze →
// Medo-Persia Silver with silver-foil.jpg → Greece Bronze/Copper with
// copper-foil.jpg → Rome Divided Iron #3B3E44 & Brittle Clay #8E3A2A), labeled
// cleanly inside <SafeBox> with CLASH (24px) + GEIST_MONO. At 1.5–3.0s, a
// monumental faceted #F9F6ED & #E8C468 Uncut Stone Mountain rises in the right
// wing (x ∈ [1475, 1880]), cleaving the Iron/Clay wing stratum with a golden
// fracture line and sending 36 mineral dust motes drifting upward in the wing.
// ═══════════════════════════════════════════════════════════════════════════════

const MAP31_PALETTE = {
  obsidian: "#0D0F12",
  obsidianDeep: "#080A0D",
  obsidianPanel: "#11151B",
  babylonLapis: "#1A3D70",
  babylonLapisBright: "#285799",
  babylonGold: "#D9A441",
  persiaSilver: "#ADB7C2",
  persiaSilverDark: "#707B88",
  greeceBronze: "#9E6334",
  greeceBronzeBright: "#CA864E",
  romeIron: "#3B3E44",
  romeIronDark: "#24272C",
  romeClay: "#8E3A2A",
  romeClayBright: "#B4533F",
  uncutStone: "#F9F6ED",
  uncutStoneMid: "#E6DFCE",
  uncutStoneShadow: "#C6BCA6",
  stoneGold: "#E8C468",
  mutedWarm: "#DDD7C8",
} as const;

const EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);

interface ClayClastSpec {
  points: string;
  fill: string;
  opacity: number;
}

interface MineralMoteSpec {
  id: number;
  baseX: number;
  startY: number;
  riseSpan: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  size: number;
  rotBase: number;
  rotSpeed: number;
  color: string;
  delaySec: number;
}

interface EmpirePlaqueSpec {
  roman: string;
  empire: string;
  date: string;
  metalNote: string;
  accent: string;
  secondaryAccent?: string;
  dateColor: string;
  localTop: number;
  localLeft: number;
  width: number;
  shearFrom: number;
  delaySec: number;
}

const EMPIRE_PLAQUES: EmpirePlaqueSpec[] = [
  {
    roman: "I",
    empire: "BABYLON",
    date: "605 BC",
    metalNote: "HEAD OF FINE GOLD · ISHTAR LAPIS",
    accent: MAP31_PALETTE.babylonGold,
    secondaryAccent: MAP31_PALETTE.babylonLapisBright,
    dateColor: MAP31_PALETTE.stoneGold,
    localTop: 300,
    localLeft: 32,
    width: 620,
    shearFrom: -72,
    delaySec: 0.04,
  },
  {
    roman: "II",
    empire: "MEDO-PERSIA",
    date: "539 BC",
    metalNote: "CHEST & ARMS OF SILVER",
    accent: MAP31_PALETTE.persiaSilver,
    dateColor: "#CBD4DE",
    localTop: 366,
    localLeft: 124,
    width: 620,
    shearFrom: 76,
    delaySec: 0.16,
  },
  {
    roman: "III",
    empire: "GREECE",
    date: "331 BC",
    metalNote: "MIDDLE & THIGHS OF BRONZE",
    accent: MAP31_PALETTE.greeceBronzeBright,
    dateColor: "#E09D67",
    localTop: 432,
    localLeft: 216,
    width: 620,
    shearFrom: -82,
    delaySec: 0.28,
  },
  {
    roman: "IV",
    empire: "ROME",
    date: "63 BC",
    metalNote: "DIVIDED IRON & BRITTLE CLAY",
    accent: MAP31_PALETTE.romeIron,
    secondaryAccent: MAP31_PALETTE.romeClayBright,
    dateColor: "#DE8674",
    localTop: 498,
    localLeft: 308,
    width: 644,
    shearFrom: 88,
    delaySec: 0.4,
  },
];

function sampleBeddingBoundaries(x: number): [number, number, number, number] {
  // Subtle tectonic horizon dip across [-220..2120] with multi-octave geological bedding relief
  const norm = (x + 220) / 2340;
  const tilt = 366 - norm * 14;
  const y0 =
    tilt +
    noise2D("dan31-b0", x / 410, 0.25) * 6.5 +
    noise2D("dan31-b0f", x / 115, 0.85) * 2.1;
  const y1 =
    y0 +
    66 +
    noise2D("dan31-b1", x / 360, 1.45) * 5.2 +
    noise2D("dan31-b1f", x / 96, 1.9) * 1.8;
  const y2 =
    y1 +
    66 +
    noise2D("dan31-b2", x / 340, 2.65) * 5.4 +
    noise2D("dan31-b2f", x / 104, 3.1) * 1.9;
  const y3 =
    y2 +
    66 +
    noise2D("dan31-b3", x / 305, 3.85) * 5.8 +
    noise2D("dan31-b3f", x / 88, 4.4) * 2.2;
  return [y0, y1, y2, y3];
}

function buildBandPolygon(
  topPts: Array<[number, number]>,
  botPts: Array<[number, number]>
): string {
  const forward = topPts
    .map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const backward = [...botPts]
    .reverse()
    .map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  return `${forward} ${backward} Z`;
}

function buildLinePath(pts: Array<[number, number]>): string {
  return pts
    .map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
}

export const Map31DanielFourEmpireStratigraphy: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–1.7s: 4 tilted metallic/geological strata bands shear horizontally into registration
  const shear0 = easeOutExpo(clamp01((sec - 0.0) / 1.32));
  const shear1 = easeOutExpo(clamp01((sec - 0.12) / 1.34));
  const shear2 = easeOutExpo(clamp01((sec - 0.24) / 1.34));
  const shear3 = easeOutExpo(clamp01((sec - 0.36) / 1.34));

  const dx0 = (1 - shear0) * -148;
  const dx1 = (1 - shear1) * 156;
  const dx2 = (1 - shear2) * -164;
  const dx3 = (1 - shear3) * 172;

  // Pre-seismic golden fault line begins glowing gently at 1.05s (visible at f36 = 1.2s),
  // followed by the monumental Uncut Stone Mountain rising at 1.5–3.0s
  const faultPreGlow = clamp01((sec - 1.02) / 0.55);
  const stoneRiseP = interpolate(sec, [1.5, 3.0], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EXPO_OUT,
  });
  const cleaveP = easeOutCubic(clamp01((sec - 1.48) / 1.15));

  // Subtle specular foil drift across the 10s cycle
  const foilShiftX = Math.sin(TAU * t) * 24;
  const foilShiftY = Math.cos(TAU * t) * 12;

  const {
    band0D,
    lapisGlazeD,
    band1D,
    band2D,
    band3LeftD,
    band3RightD,
    topEdge0D,
    topEdge1D,
    topEdge2D,
    topEdge3D,
    persiaVeinAD,
    persiaVeinBD,
    greeceCleavageLines,
    clayClastsLeft,
    clayClastsRight,
    fractureSeams,
    faultCrackD,
    faultBranches,
    motes,
  } = React.useMemo(() => {
    const X_MIN = -220;
    const X_MAX = 2120;
    const STEPS = 118;
    const b0: Array<[number, number]> = [];
    const b0Glaze: Array<[number, number]> = [];
    const b1: Array<[number, number]> = [];
    const b2: Array<[number, number]> = [];
    const b3: Array<[number, number]> = [];
    const pVeinA: Array<[number, number]> = [];
    const pVeinB: Array<[number, number]> = [];

    for (let i = 0; i <= STEPS; i++) {
      const x = X_MIN + ((X_MAX - X_MIN) * i) / STEPS;
      const [y0, y1, y2, y3] = sampleBeddingBoundaries(x);
      b0.push([x, y0]);
      b0Glaze.push([x, y0 + 18]);
      b1.push([x, y1]);
      b2.push([x, y2]);
      b3.push([x, y3]);
      pVeinA.push([x, y1 + (y2 - y1) * 0.34 + noise2D("pva", x / 160, 0.5) * 2.4]);
      pVeinB.push([x, y1 + (y2 - y1) * 0.68 + noise2D("pvb", x / 150, 1.7) * 2.4]);
    }

    // Split Stratum IV (Rome Iron & Clay) along the jagged right-wing cleavage fault at x ≈ 1678
    // so when the Uncut Stone rises (1.5–3.0s), the right-wing Iron/Clay stratum physically parts!
    const FAULT_TOP_X = 1676;
    const FAULT_BOT_X = 1692;
    const faultPts: Array<[number, number]> = [];
    const FAULT_SEGS = 18;
    const [, , , y3AtFault] = sampleBeddingBoundaries(FAULT_TOP_X);
    for (let k = 0; k <= FAULT_SEGS; k++) {
      const f = k / FAULT_SEGS;
      const fy = y3AtFault - 4 + f * (WALL_H + 28 - (y3AtFault - 4));
      const jag =
        k === 0 || k === FAULT_SEGS
          ? 0
          : noise2D("dan31-fault", f * 7.5, 2.1) * 14;
      const fx = FAULT_TOP_X + (FAULT_BOT_X - FAULT_TOP_X) * f + jag;
      faultPts.push([fx, fy]);
    }

    const b3LeftTop = b3.filter(([x]) => x <= FAULT_TOP_X);
    b3LeftTop.push(faultPts[0]);
    const b3LeftPoly = [
      ...b3LeftTop,
      ...faultPts.slice(1),
      [X_MIN, WALL_H + 24] as [number, number],
    ];

    const b3RightTop: Array<[number, number]> = [
      faultPts[0],
      ...b3.filter(([x]) => x > FAULT_TOP_X),
    ];
    const b3RightPoly: Array<[number, number]> = [
      ...b3RightTop,
      [X_MAX, WALL_H + 24],
      ...[...faultPts].reverse(),
    ];

    const toClosedD = (pts: Array<[number, number]>) =>
      `${pts
        .map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
        .join(" ")} Z`;

    // Diagonal bronze tectonic cleavage striations inside Stratum III
    const gCleavage: Array<{ x1: number; y1: number; x2: number; y2: number; op: number }> = [];
    for (let c = 0; c < 44; c++) {
      const cx = -120 + c * 48 + pr(3100 + c) * 18;
      const [, , cy2, cy3] = sampleBeddingBoundaries(cx);
      gCleavage.push({
        x1: cx + 18,
        y1: cy2 + 5,
        x2: cx - 22,
        y2: cy3 - 5,
        op: 0.16 + pr(3200 + c) * 0.2,
      });
    }

    // Angular brittle Terracotta Clay (#8E3A2A) clasts & unmixed fracture seams inside Rome Iron (#3B3E44)
    const clastsL: ClayClastSpec[] = [];
    const clastsR: ClayClastSpec[] = [];
    const seams: Array<{ d: string; isRight: boolean }> = [];

    for (let m = 0; m < 58; m++) {
      const cx = -110 + m * 36 + (pr(4100 + m) - 0.5) * 22;
      const [, , , yTop] = sampleBeddingBoundaries(cx);
      const cy = yTop + 16 + pr(4200 + m) * (WALL_H - yTop - 26);
      const rx = 14 + pr(4300 + m) * 24;
      const ry = 8 + pr(4400 + m) * 14;
      const sides = 5 + Math.floor(pr(4500 + m) * 3);
      const rot = pr(4600 + m) * TAU;
      const verts: string[] = [];
      for (let v = 0; v < sides; v++) {
        const ang = rot + (v / sides) * TAU;
        const radScale = 0.72 + pr(4700 + m * 11 + v) * 0.44;
        const vx = cx + Math.cos(ang) * rx * radScale;
        const vy = cy + Math.sin(ang) * ry * radScale;
        verts.push(`${vx.toFixed(1)},${vy.toFixed(1)}`);
      }
      const spec: ClayClastSpec = {
        points: verts.join(" "),
        fill: m % 3 === 0 ? MAP31_PALETTE.romeClayBright : MAP31_PALETTE.romeClay,
        opacity: 0.68 + pr(4800 + m) * 0.26,
      };
      if (cx < FAULT_TOP_X - 18) {
        clastsL.push(spec);
      } else if (cx > FAULT_BOT_X + 18) {
        clastsR.push(spec);
      }

      if (m % 2 === 0) {
        const sx2 = cx + (pr(4900 + m) - 0.5) * 44;
        const sy2 = Math.min(WALL_H - 4, cy + 16 + pr(4950 + m) * 26);
        const mx = (cx + sx2) / 2 + (pr(4980 + m) - 0.5) * 14;
        const my = (cy + sy2) / 2;
        seams.push({
          d: `M ${cx.toFixed(1)} ${(cy - 10).toFixed(1)} L ${mx.toFixed(1)} ${my.toFixed(1)} L ${sx2.toFixed(1)} ${sy2.toFixed(1)}`,
          isRight: cx >= FAULT_TOP_X,
        });
      }
    }

    // Secondary golden fracture branches radiating in the right wing (x ∈ [1510, 1870])
    const branches = [
      `M ${faultPts[3][0].toFixed(1)} ${faultPts[3][1].toFixed(1)} L ${(faultPts[3][0] - 46).toFixed(1)} ${(faultPts[3][1] + 24).toFixed(1)} L ${(faultPts[3][0] - 88).toFixed(1)} ${(faultPts[3][1] + 54).toFixed(1)}`,
      `M ${faultPts[6][0].toFixed(1)} ${faultPts[6][1].toFixed(1)} L ${(faultPts[6][0] + 52).toFixed(1)} ${(faultPts[6][1] + 19).toFixed(1)} L ${(faultPts[6][0] + 96).toFixed(1)} ${(faultPts[6][1] + 48).toFixed(1)}`,
      `M ${faultPts[10][0].toFixed(1)} ${faultPts[10][1].toFixed(1)} L ${(faultPts[10][0] - 62).toFixed(1)} ${(faultPts[10][1] + 32).toFixed(1)}`,
      `M ${faultPts[12][0].toFixed(1)} ${faultPts[12][1].toFixed(1)} L ${(faultPts[12][0] + 68).toFixed(1)} ${(faultPts[12][1] + 28).toFixed(1)}`,
    ];

    // 36 mineral dust motes strictly in the right wing (x ∈ [1486, 1874])
    const motePalette = [
      MAP31_PALETTE.uncutStone,
      MAP31_PALETTE.stoneGold,
      MAP31_PALETTE.romeClayBright,
      MAP31_PALETTE.persiaSilver,
      MAP31_PALETTE.babylonGold,
    ];
    const moteSpecs: MineralMoteSpec[] = Array.from({ length: 36 }, (_, idx) => {
      const baseX = 1492 + pr(5100 + idx) * 374; // [1492..1866] strictly inside [1475, 1880]
      const startY = 540 + pr(5200 + idx) * 145;
      const riseSpan = 220 + pr(5300 + idx) * 270;
      return {
        id: idx,
        baseX,
        startY,
        riseSpan,
        driftAmp: 6 + pr(5400 + idx) * 12,
        driftFreq: 1 + Math.floor(pr(5500 + idx) * 2),
        phase: pr(5600 + idx) * TAU,
        size: 2.1 + pr(5700 + idx) * 3.4,
        rotBase: pr(5800 + idx) * 360,
        rotSpeed: (pr(5900 + idx) - 0.5) * 140,
        color: motePalette[idx % motePalette.length],
        delaySec: 1.52 + pr(6000 + idx) * 0.72,
      };
    });

    return {
      band0D: buildBandPolygon(b0, b1),
      lapisGlazeD: buildBandPolygon(b0, b0Glaze),
      band1D: buildBandPolygon(b1, b2),
      band2D: buildBandPolygon(b2, b3),
      band3LeftD: toClosedD(b3LeftPoly),
      band3RightD: toClosedD(b3RightPoly),
      topEdge0D: buildLinePath(b0),
      topEdge1D: buildLinePath(b1),
      topEdge2D: buildLinePath(b2),
      topEdge3D: buildLinePath(b3),
      persiaVeinAD: buildLinePath(pVeinA),
      persiaVeinBD: buildLinePath(pVeinB),
      greeceCleavageLines: gCleavage,
      clayClastsLeft: clastsL,
      clayClastsRight: clastsR,
      fractureSeams: seams,
      faultCrackD: buildLinePath(faultPts),
      faultBranches: branches,
      motes: moteSpecs,
    };
  }, []);

  // Monumental Faceted Uncut Stone Mountain geometry strictly inside right wing x ∈ [1475, 1880]
  const stoneTranslateY = (1 - stoneRiseP) * 455;
  const faultDrawEv = evolvePath(clamp01(faultPreGlow * 0.45 + cleaveP * 0.75), faultCrackD);

  // Left-wing clinometer survey arc draw-on (purely geometric, zero text outside SafeBox)
  const surveyDrawP = easeOutCubic(clamp01(sec / 1.4));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: MAP31_PALETTE.obsidian,
        overflow: "hidden",
      }}
    >
      {/* Subtle obsidian sky gradient + upper sanctuary vignette keeping center luminance serene */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 68% 58% at 50% 24%, #151922 0%, ${MAP31_PALETTE.obsidian} 62%, ${MAP31_PALETTE.obsidianDeep} 100%)`,
          pointerEvents: "none",
        }}
      />

      {/* Full-Wall Cartographic Grid, 4 Multi-Metal Geological Strata & Right-Wing Uncut Stone Massif */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          {/* Metallic Foil Patterns (preloaded via Materials.tsx) */}
          <pattern
            id={`${uid}-gold-foil`}
            patternUnits="userSpaceOnUse"
            width={640}
            height={360}
            patternTransform={`translate(${foilShiftX.toFixed(1)} ${foilShiftY.toFixed(1)})`}
          >
            <image
              href={staticFile("textures/gold-foil.jpg")}
              x={0}
              y={0}
              width={640}
              height={360}
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          <pattern
            id={`${uid}-silver-foil`}
            patternUnits="userSpaceOnUse"
            width={640}
            height={360}
            patternTransform={`translate(${(-foilShiftX * 0.85).toFixed(1)} ${foilShiftY.toFixed(1)})`}
          >
            <image
              href={staticFile("textures/silver-foil.jpg")}
              x={0}
              y={0}
              width={640}
              height={360}
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          <pattern
            id={`${uid}-copper-foil`}
            patternUnits="userSpaceOnUse"
            width={640}
            height={360}
            patternTransform={`translate(${(foilShiftX * 0.7).toFixed(1)} ${(-foilShiftY).toFixed(1)})`}
          >
            <image
              href={staticFile("textures/copper-foil.jpg")}
              x={0}
              y={0}
              width={640}
              height={360}
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          {/* Babylon Ishtar Lapis Glaze Gradient */}
          <linearGradient id={`${uid}-lapis-glaze`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#143059" />
            <stop offset="35%" stopColor={MAP31_PALETTE.babylonLapis} />
            <stop offset="70%" stopColor={MAP31_PALETTE.babylonLapisBright} />
            <stop offset="100%" stopColor="#143059" />
          </linearGradient>

          {/* Rome Forged Iron Gradient */}
          <linearGradient id={`${uid}-forged-iron`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#484C54" />
            <stop offset="45%" stopColor={MAP31_PALETTE.romeIron} />
            <stop offset="100%" stopColor={MAP31_PALETTE.romeIronDark} />
          </linearGradient>

          {/* Uncut Stone Facet Lighting Gradients (warm alabaster & gold) */}
          <linearGradient id={`${uid}-stone-sunlit`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={MAP31_PALETTE.uncutStone} />
            <stop offset="65%" stopColor="#F2ECE0" />
            <stop offset="100%" stopColor={MAP31_PALETTE.uncutStoneMid} />
          </linearGradient>

          <linearGradient id={`${uid}-stone-gold-face`} x1="0%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor={MAP31_PALETTE.uncutStone} />
            <stop offset="48%" stopColor={MAP31_PALETTE.stoneGold} />
            <stop offset="100%" stopColor={MAP31_PALETTE.babylonGold} />
          </linearGradient>

          <linearGradient id={`${uid}-stone-east-shade`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E4DDD0" />
            <stop offset="55%" stopColor={MAP31_PALETTE.uncutStoneShadow} />
            <stop offset="100%" stopColor="#9C927F" />
          </linearGradient>

          <radialGradient id={`${uid}-fault-aura`} cx="50%" cy="55%" r="55%">
            <stop offset="0%" stopColor={MAP31_PALETTE.stoneGold} stopOpacity={0.5} />
            <stop offset="48%" stopColor={MAP31_PALETTE.babylonGold} stopOpacity={0.18} />
            <stop offset="100%" stopColor={MAP31_PALETTE.obsidian} stopOpacity={0} />
          </radialGradient>

          <filter id={`${uid}-stratum-shadow`} x="-10%" y="-15%" width="120%" height="130%">
            <feDropShadow
              dx={0}
              dy={-4}
              stdDeviation={6}
              floodColor="#050608"
              floodOpacity={0.62}
            />
          </filter>

          <filter id={`${uid}-stone-shadow`} x="-20%" y="-15%" width="140%" height="130%">
            <feDropShadow
              dx={-14}
              dy={8}
              stdDeviation={14}
              floodColor="#060709"
              floodOpacity={0.68}
            />
          </filter>

          <clipPath id={`${uid}-right-wing-stone-clip`}>
            <rect x={1470} y={0} width={430} height={WALL_H} />
          </clipPath>
        </defs>

        {/* Faint Cartographic Meridian & Horizon Survey Grid in Obsidian Sky */}
        <g opacity={0.12}>
          {[160, 320, 480, 640, 950, 1260, 1420, 1580, 1740].map((gx) => (
            <line
              key={gx}
              x1={gx}
              y1={0}
              x2={gx}
              y2={390}
              stroke={MAP31_PALETTE.persiaSilver}
              strokeWidth={0.8}
              strokeDasharray="3 7"
            />
          ))}
          {[110, 195, 280].map((gy) => (
            <line
              key={gy}
              x1={0}
              y1={gy}
              x2={WALL_W}
              y2={gy}
              stroke={MAP31_PALETTE.persiaSilver}
              strokeWidth={0.75}
              strokeDasharray="2 8"
            />
          ))}
        </g>

        {/* Left Outer Wing Stratigraphic Clinometer & Babylonian Star Survey Instrument (x ∈ [56, 396], zero text) */}
        <g opacity={0.44 * surveyDrawP}>
          <circle
            cx={224}
            cy={212}
            r={94}
            fill="none"
            stroke={MAP31_PALETTE.babylonGold}
            strokeWidth={1.2}
          />
          <circle
            cx={224}
            cy={212}
            r={74}
            fill="none"
            stroke={MAP31_PALETTE.persiaSilver}
            strokeWidth={0.85}
            strokeDasharray="4 5"
          />
          {/* 8-Point Ishtar Geometric Compass Star */}
          {Array.from({ length: 8 }, (_, k) => {
            const ang = (k / 8) * TAU;
            const rOuter = k % 2 === 0 ? 64 : 42;
            return (
              <line
                key={k}
                x1={224}
                y1={212}
                x2={224 + Math.cos(ang) * rOuter}
                y2={212 + Math.sin(ang) * rOuter}
                stroke={k % 2 === 0 ? MAP31_PALETTE.babylonGold : MAP31_PALETTE.babylonLapisBright}
                strokeWidth={k % 2 === 0 ? 1.4 : 1.0}
              />
            );
          })}
          <circle
            cx={224}
            cy={212}
            r={12}
            fill={MAP31_PALETTE.babylonLapis}
            stroke={MAP31_PALETTE.babylonGold}
            strokeWidth={1.3}
          />
          {/* Vertical Geological Core Plumb Line linking down to the 4 strata */}
          <line
            x1={224}
            y1={306}
            x2={224}
            y2={364}
            stroke={MAP31_PALETTE.babylonGold}
            strokeWidth={1.1}
            strokeDasharray="3 4"
          />
          {Array.from({ length: 25 }, (_, tick) => {
            const ty = 92 + tick * 10;
            const major = tick % 5 === 0;
            return (
              <line
                key={tick}
                x1={78}
                y1={ty}
                x2={major ? 96 : 88}
                y2={ty}
                stroke={major ? MAP31_PALETTE.babylonGold : MAP31_PALETTE.persiaSilver}
                strokeWidth={major ? 1.3 : 0.8}
              />
            );
          })}
          <line
            x1={78}
            y1={92}
            x2={78}
            y2={332}
            stroke={MAP31_PALETTE.persiaSilver}
            strokeWidth={0.9}
          />
        </g>

        {/* ── STRATUM I: BABYLON (Gold Foil #D9A441 + Ishtar Lapis #1A3D70 Glaze) ── */}
        <g
          transform={`translate(${dx0.toFixed(2)} 0)`}
          opacity={clamp01(shear0 * 1.45)}
          filter={`url(#${uid}-stratum-shadow)`}
        >
          <path d={band0D} fill={MAP31_PALETTE.babylonGold} />
          <path d={band0D} fill={`url(#${uid}-gold-foil)`} opacity={0.66} />
          {/* Dark subtle warm depth glaze across center so plaques pop cleanly */}
          <path d={band0D} fill="#1A1205" opacity={0.22} />
          {/* Ishtar Gate Lapis Lazuli Glazed Upper Architectural Frieze */}
          <path d={lapisGlazeD} fill={`url(#${uid}-lapis-glaze)`} opacity={0.94} />
          {/* Left-Wing Ishtar Lapis & Gold Crenellation Rosettes */}
          {Array.from({ length: 9 }, (_, r) => {
            const rx = 44 + r * 42;
            const [ry0] = sampleBeddingBoundaries(rx);
            return (
              <g key={r} transform={`translate(${rx.toFixed(1)} ${(ry0 + 9).toFixed(1)})`}>
                <circle r={4.2} fill={MAP31_PALETTE.babylonGold} opacity={0.88} />
                <circle r={1.8} fill={MAP31_PALETTE.babylonLapis} />
              </g>
            );
          })}
          <path
            d={topEdge0D}
            fill="none"
            stroke={MAP31_PALETTE.stoneGold}
            strokeWidth={2.0}
            opacity={0.9}
          />
        </g>

        {/* ── STRATUM II: MEDO-PERSIA (Silver Foil #ADB7C2) ── */}
        <g
          transform={`translate(${dx1.toFixed(2)} 0)`}
          opacity={clamp01(shear1 * 1.45)}
          filter={`url(#${uid}-stratum-shadow)`}
        >
          <path d={band1D} fill={MAP31_PALETTE.persiaSilver} />
          <path d={band1D} fill={`url(#${uid}-silver-foil)`} opacity={0.72} />
          <path d={band1D} fill="#11161D" opacity={0.24} />
          {/* Dual Achaemenid Lamination Veins (Medes & Persians) */}
          <path
            d={persiaVeinAD}
            fill="none"
            stroke="#E4EBF2"
            strokeWidth={1.25}
            opacity={0.55}
          />
          <path
            d={persiaVeinBD}
            fill="none"
            stroke={MAP31_PALETTE.persiaSilverDark}
            strokeWidth={1.4}
            opacity={0.65}
          />
          <path
            d={topEdge1D}
            fill="none"
            stroke="#E3EAF0"
            strokeWidth={1.7}
            opacity={0.85}
          />
        </g>

        {/* ── STRATUM III: GREECE (Bronze / Copper Foil #9E6334) ── */}
        <g
          transform={`translate(${dx2.toFixed(2)} 0)`}
          opacity={clamp01(shear2 * 1.45)}
          filter={`url(#${uid}-stratum-shadow)`}
        >
          <path d={band2D} fill={MAP31_PALETTE.greeceBronze} />
          <path d={band2D} fill={`url(#${uid}-copper-foil)`} opacity={0.74} />
          <path d={band2D} fill="#1C0E05" opacity={0.26} />
          {greeceCleavageLines.map((ln, idx) => (
            <line
              key={idx}
              x1={ln.x1}
              y1={ln.y1}
              x2={ln.x2}
              y2={ln.y2}
              stroke="#E6A870"
              strokeWidth={1.15}
              opacity={ln.op}
            />
          ))}
          <path
            d={topEdge2D}
            fill="none"
            stroke={MAP31_PALETTE.greeceBronzeBright}
            strokeWidth={1.8}
            opacity={0.88}
          />
        </g>

        {/* ── STRATUM IV: ROME (Divided Forged Iron #3B3E44 & Brittle Terracotta Clay #8E3A2A) ── */}
        <g
          transform={`translate(${dx3.toFixed(2)} 0)`}
          opacity={clamp01(shear3 * 1.45)}
          filter={`url(#${uid}-stratum-shadow)`}
        >
          {/* Left-of-fault Iron/Clay tectonic block */}
          <g
            transform={`translate(${(-cleaveP * 7).toFixed(2)} ${(cleaveP * 2.5).toFixed(2)})`}
          >
            <path d={band3LeftD} fill={`url(#${uid}-forged-iron)`} />
            {clayClastsLeft.map((cl, idx) => (
              <polygon
                key={idx}
                points={cl.points}
                fill={cl.fill}
                opacity={cl.opacity}
                stroke="#1E1816"
                strokeWidth={0.9}
              />
            ))}
            {fractureSeams
              .filter((s) => !s.isRight)
              .map((s, idx) => (
                <path
                  key={idx}
                  d={s.d}
                  fill="none"
                  stroke="#181A1E"
                  strokeWidth={1.35}
                  opacity={0.75}
                />
              ))}
          </g>

          {/* Right-of-fault Iron/Clay wing block — physically cleaved outward as Uncut Stone rises */}
          <g
            transform={`translate(${(cleaveP * 11).toFixed(2)} ${(cleaveP * 4).toFixed(2)})`}
          >
            <path d={band3RightD} fill={`url(#${uid}-forged-iron)`} />
            {clayClastsRight.map((cl, idx) => (
              <polygon
                key={idx}
                points={cl.points}
                fill={cl.fill}
                opacity={cl.opacity}
                stroke="#1E1816"
                strokeWidth={0.9}
              />
            ))}
            {fractureSeams
              .filter((s) => s.isRight)
              .map((s, idx) => (
                <path
                  key={idx}
                  d={s.d}
                  fill="none"
                  stroke="#181A1E"
                  strokeWidth={1.35}
                  opacity={0.75}
                />
              ))}
          </g>

          <path
            d={topEdge3D}
            fill="none"
            stroke="#7B808A"
            strokeWidth={1.6}
            opacity={0.78}
          />
        </g>

        {/* ── RIGHT-WING UNCUT STONE MOUNTAIN & GOLDEN CLEAVAGE FAULT (x ∈ [1475, 1880]) ── */}
        <g clipPath={`url(#${uid}-right-wing-stone-clip)`}>
          {/* Radiant Golden Seismic Aura at Cleavage Point */}
          <ellipse
            cx={1682}
            cy={520}
            rx={195}
            ry={210}
            fill={`url(#${uid}-fault-aura)`}
            opacity={0.25 * faultPreGlow + 0.75 * stoneRiseP}
          />

          {/* Monumental Faceted Uncut Stone Mountain ("cut out by no human hand") */}
          {stoneRiseP > 0.002 && (
            <g
              transform={`translate(0 ${stoneTranslateY.toFixed(2)})`}
              filter={`url(#${uid}-stone-shadow)`}
            >
              {/* Western Lower Buttress Facet (x: 1478..1612) */}
              <polygon
                points="1478,706 1534,404 1614,462 1586,706"
                fill={`url(#${uid}-stone-sunlit)`}
              />
              {/* Western Shoulder Peak Facet (x: 1534..1684) */}
              <polygon
                points="1534,404 1588,224 1656,318 1614,462"
                fill={MAP31_PALETTE.uncutStone}
              />
              {/* Golden Crystalline Ridge Facet */}
              <polygon
                points="1588,224 1684,110 1656,318"
                fill={`url(#${uid}-stone-gold-face)`}
              />
              {/* Main Sunlit Central Monolith Face */}
              <polygon
                points="1684,110 1656,318 1614,462 1586,706 1686,706 1702,388"
                fill={MAP31_PALETTE.uncutStone}
              />
              {/* Subtle Gold-Foil Crystalline Vein Overlay on Central Monolith */}
              <polygon
                points="1684,110 1656,318 1702,388"
                fill={`url(#${uid}-gold-foil)`}
                opacity={0.26}
              />
              {/* Eastern Mid-Lit Spine Facet */}
              <polygon
                points="1684,110 1768,204 1702,388"
                fill={MAP31_PALETTE.uncutStoneMid}
              />
              {/* Eastern Shadow Chiseled Escarpment */}
              <polygon
                points="1768,204 1832,374 1756,474 1702,388"
                fill={`url(#${uid}-stone-east-shade)`}
              />
              {/* Eastern Lower Flank to x = 1880 */}
              <polygon
                points="1702,388 1756,474 1880,706 1686,706"
                fill={MAP31_PALETTE.uncutStoneShadow}
              />
              <polygon
                points="1832,374 1880,706 1756,474"
                fill="#A89E8A"
              />

              {/* Crisp Chiseled Crystalline Ridge Seams */}
              <g
                fill="none"
                stroke={MAP31_PALETTE.stoneGold}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline
                  points="1478,706 1534,404 1588,224 1684,110 1768,204 1832,374 1880,706"
                  stroke={MAP31_PALETTE.uncutStone}
                  strokeWidth={1.8}
                  opacity={0.92}
                />
                <polyline
                  points="1684,110 1656,318 1614,462 1586,706"
                  strokeWidth={1.7}
                  opacity={0.88}
                />
                <polyline
                  points="1684,110 1702,388 1686,706"
                  strokeWidth={1.9}
                  opacity={0.95}
                />
                <polyline
                  points="1588,224 1656,318 1702,388 1768,204"
                  strokeWidth={1.2}
                  opacity={0.72}
                />
                <polyline
                  points="1534,404 1614,462 1702,388 1756,474 1832,374"
                  strokeWidth={1.1}
                  opacity={0.62}
                />
              </g>
            </g>
          )}

          {/* Golden Fracture Cleavage Line splitting the Iron & Clay Wing Stratum */}
          {faultPreGlow > 0.01 && (
            <g>
              <path
                d={faultCrackD}
                fill="none"
                stroke={MAP31_PALETTE.babylonGold}
                strokeWidth={7.5}
                strokeLinecap="round"
                opacity={0.28 * faultPreGlow + 0.34 * cleaveP}
                strokeDasharray={faultDrawEv.strokeDasharray}
                strokeDashoffset={faultDrawEv.strokeDashoffset}
              />
              <path
                d={faultCrackD}
                fill="none"
                stroke={MAP31_PALETTE.stoneGold}
                strokeWidth={3.0}
                strokeLinecap="round"
                opacity={0.55 * faultPreGlow + 0.45 * cleaveP}
                strokeDasharray={faultDrawEv.strokeDasharray}
                strokeDashoffset={faultDrawEv.strokeDashoffset}
              />
              <path
                d={faultCrackD}
                fill="none"
                stroke={MAP31_PALETTE.uncutStone}
                strokeWidth={1.35}
                strokeLinecap="round"
                opacity={0.4 * faultPreGlow + 0.6 * cleaveP}
                strokeDasharray={faultDrawEv.strokeDasharray}
                strokeDashoffset={faultDrawEv.strokeDashoffset}
              />
              {cleaveP > 0.08 &&
                faultBranches.map((bd, bIdx) => {
                  const bEv = evolvePath(clamp01((cleaveP - bIdx * 0.1) / 0.7), bd);
                  return (
                    <path
                      key={bIdx}
                      d={bd}
                      fill="none"
                      stroke={MAP31_PALETTE.stoneGold}
                      strokeWidth={1.65}
                      strokeLinecap="round"
                      opacity={0.82 * cleaveP}
                      strokeDasharray={bEv.strokeDasharray}
                      strokeDashoffset={bEv.strokeDashoffset}
                    />
                  );
                })}
            </g>
          )}

          {/* 36 Rising Mineral Dust Motes strictly inside Right Wing (x ∈ [1486, 1874]) */}
          {sec >= 1.5 &&
            motes.map((m) => {
              const elapsed = Math.max(0, sec - m.delaySec);
              if (elapsed <= 0) return null;
              const cycle = (elapsed * 0.24) % 1;
              const fadeIn = clamp01(elapsed / 0.45);
              const envelope = Math.sin(Math.PI * cycle);
              const mx = Math.max(
                1482,
                Math.min(
                  1876,
                  m.baseX + Math.sin(TAU * m.driftFreq * t + m.phase) * m.driftAmp
                )
              );
              const my = m.startY - cycle * m.riseSpan;
              const rot = m.rotBase + elapsed * m.rotSpeed;
              const s = m.size;
              return (
                <g
                  key={m.id}
                  transform={`translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                  opacity={fadeIn * (0.28 + 0.68 * envelope)}
                >
                  <polygon
                    points={`0,${(-s).toFixed(1)} ${(s * 0.78).toFixed(1)},0 0,${s.toFixed(1)} ${(-s * 0.78).toFixed(1)},0`}
                    fill={m.color}
                  />
                </g>
              );
            })}
        </g>
      </svg>

      {/* ── SAFEBOX TYPOGRAPHY & STEPPED STRATIGRAPHIC MONOLITH LABELS ── */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "flex-start",
          alignItems: "center",
        }}
      >
        {/* Upper Scripture & Prophetic Headline Zone (localY: 2..280) */}
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            paddingTop: 2,
          }}
        >
          {/* Reference Eyebrow Cartouche */}
          <BaselineGlide delay={0} duration={20}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "5px 16px",
                borderRadius: 999,
                backgroundColor: "rgba(13, 15, 18, 0.86)",
                border: "1px solid rgba(217, 164, 65, 0.42)",
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 13.5,
                fontWeight: 600,
                letterSpacing: "0.15em",
                color: MAP31_PALETTE.stoneGold,
              }}
            >
              <span>DANIEL 2:31–45 · THE UNCUT STONE &amp; THE FOUR KINGDOMS</span>
            </div>
          </BaselineGlide>

          {/* Main Prophetic Headline: Erode wght 600 + True Italic (56px, #F9F6ED) */}
          <KerningSettle
            delay={4}
            duration={28}
            fromEm={0.045}
            toEm={-0.014}
            style={{ marginTop: 12 }}
          >
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ERODE,
                fontVariationSettings: '"wght" 600',
                fontSize: 56,
                lineHeight: 1.09,
                color: MAP31_PALETTE.uncutStone,
                textShadow: "0 4px 18px rgba(8, 10, 13, 0.72)",
              }}
            >
              <div>A Kingdom That Shall</div>
              <div style={{ fontStyle: "italic" }}>
                Never Be{" "}
                <GoldFoilText style={{ fontStyle: "italic" }}>Destroyed</GoldFoilText>
              </div>
            </div>
          </KerningSettle>

          {/* Verbatim Daniel 2:44b ESV Clause (zero ellipsis!) */}
          <BaselineGlide delay={14} duration={24} style={{ marginTop: 12 }}>
            <div
              style={{
                maxWidth: 850,
                fontFamily: FOUNDRY_FONTS.ERODE,
                fontVariationSettings: '"wght" 460',
                fontSize: 22,
                lineHeight: 1.4,
                color: MAP31_PALETTE.mutedWarm,
              }}
            >
              “It shall break in pieces all these kingdoms and bring them to an end,
              and it shall stand forever.”
            </div>
          </BaselineGlide>

          {/* Chronological Stratigraphic Datum Strip */}
          <BaselineGlide delay={20} duration={22} style={{ marginTop: 8 }}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 12.5,
                fontWeight: 500,
                letterSpacing: "0.16em",
                color: MAP31_PALETTE.persiaSilver,
              }}
            >
              605 BC · 539 BC · 331 BC · 63 BC · DAN 2:44
            </div>
          </BaselineGlide>
        </div>

        {/* Lower Stepped Geological Era Monolith Plaques (localY: 300..542, zero overlap!) */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
          }}
        >
          {EMPIRE_PLAQUES.map((pl) => {
            const p = easeOutExpo(clamp01((sec - pl.delaySec) / 1.25));
            const tx = (1 - p) * pl.shearFrom;
            return (
              <div
                key={pl.empire}
                style={{
                  position: "absolute",
                  top: pl.localTop,
                  left: pl.localLeft,
                  width: pl.width,
                  height: 44,
                  transform: `translateX(${tx.toFixed(2)}px)`,
                  opacity: clamp01(p * 1.4),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0 16px 0 0",
                  backgroundColor: "rgba(13, 15, 18, 0.88)",
                  border: "1px solid rgba(249, 246, 237, 0.16)",
                  borderRadius: 4,
                  boxShadow: "0 6px 18px rgba(5, 6, 8, 0.54)",
                  overflow: "hidden",
                }}
              >
                {/* Dual or Single Metallic Core Swatch Bar */}
                <div style={{ display: "flex", alignItems: "center", height: "100%" }}>
                  <div
                    style={{
                      width: 7,
                      height: "100%",
                      background: pl.secondaryAccent
                        ? `linear-gradient(180deg, ${pl.accent} 50%, ${pl.secondaryAccent} 50%)`
                        : pl.accent,
                    }}
                  />
                  <span
                    style={{
                      marginLeft: 12,
                      width: 26,
                      textAlign: "left",
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 13,
                      fontWeight: 600,
                      color: pl.dateColor,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {pl.roman}
                  </span>
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.CLASH,
                      fontVariationSettings: '"wght" 620',
                      fontSize: 24,
                      letterSpacing: "0.04em",
                      color: MAP31_PALETTE.uncutStone,
                    }}
                  >
                    {pl.empire}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                    fontSize: 13,
                    fontWeight: 500,
                    letterSpacing: "0.09em",
                  }}
                >
                  <span style={{ color: "#C2BCB0" }}>{pl.metalNote}</span>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: 3,
                      backgroundColor: "rgba(249, 246, 237, 0.08)",
                      color: pl.dateColor,
                      fontWeight: 600,
                    }}
                  >
                    {pl.date}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Right-Aligned Uncut Stone Horizon Indicator Badge inside SafeBox (localLeft: 706..996, localTop: 300..344) */}
          <div
            style={{
              position: "absolute",
              top: 300,
              left: 706,
              width: 292,
              height: 44,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              backgroundColor: "rgba(13, 15, 18, 0.9)",
              border: `1px solid rgba(232, 196, 104, ${(0.25 + 0.55 * stoneRiseP).toFixed(2)})`,
              borderRadius: 4,
              boxShadow: "0 6px 18px rgba(5, 6, 8, 0.52)",
              opacity: interpolate(frame, [32, 54], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              transform: `translateX(${((1 - stoneRiseP) * 14).toFixed(1)}px)`,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 12.5,
              fontWeight: 600,
              letterSpacing: "0.1em",
              color: MAP31_PALETTE.uncutStone,
            }}
          >
            <span style={{ color: MAP31_PALETTE.stoneGold }}>◆</span>
            <span>UNCUT STONE · NO HUMAN HAND →</span>
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 06B (Design #31) Anthology Registry Spec ────────────────

export const CARTOGRAPHY_B_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "MAP-31-Daniel-Four-Empire-Stratigraphy",
    world: "W06",
    number: 31,
    title: "Four-Empire Metallic Stratigraphic Horizon Cleaved by the Uncut Stone",
    component: Map31DanielFourEmpireStratigraphy,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
