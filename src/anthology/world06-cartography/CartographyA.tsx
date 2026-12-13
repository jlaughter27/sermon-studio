import React from "react";
import { AbsoluteFill } from "remotion";
import { geoMercator, geoPath } from "d3-geo";
import { area, curveCatmullRom, curveMonotoneX, line } from "d3-shape";
import { feature } from "topojson-client";
import worldAtlas from "world-atlas/countries-110m.json";
import { noise2D } from "@remotion/noise";
import { evolvePath } from "@remotion/paths";
import rough from "roughjs";
import { DrawPath, GoldFoilText, PaperPrintOverlay } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import {
  FPS,
  SAMPLE_FRAMES,
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  pr,
  useTimeline,
} from "../../core/constants";
import { BaselineGlide, KerningSettle } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #28 · MAP-28-Sinai-Topographic-Exodus
// Exodus 13–19 / Deuteronomy 8 ("Through the Wilderness to Horeb")
// Hypsometric topographic survey map (1900×700): d3-geo (geoMercator centered on
// Sinai Peninsula [33.6, 29.1] with world-atlas/countries-110m.json coastlines +
// #2B5A64 Red Sea / Gulf of Suez / Gulf of Aqaba bathymetry contours) + 14
// deterministic @remotion/noise hypsometric elevation contour rings peeling up
// (0–1.2s) from #E7DAC2 plain through #C39262 plateau to #8B5537 Horeb granite
// massif. Over 0.8–2.8s, a 4.5px beaten-gold route (#E6B84C with #231D18 casing)
// winds from Goshen to Mt. Sinai (+2,285m) synchronized 1:1 with a bottom
// SafeBox d3-shape elevation cross-section profile card (height: 125px).
// ═══════════════════════════════════════════════════════════════════════════════

const MAP28_PALETTE = {
  surveySand: "#E7DAC2",
  plateauOchre: "#C39262",
  graniteMassif: "#8B5537",
  bathymetryTeal: "#2B5A64",
  bathymetryDeep: "#1F444C",
  bathymetryShelf: "#376E7A",
  beatenGold: "#E6B84C",
  surveyInk: "#231D18",
  warmSpark: "#FAF2D8",
} as const;

interface ExodusCampStop {
  id: string;
  label: string;
  elevTag: string;
  lon: number;
  lat: number;
  sFrac: number;
  elevM: number;
  side: "left" | "right";
  dy: number;
}

const EXODUS_STOPS: ExodusCampStop[] = [
  {
    id: "goshen",
    label: "Goshen",
    elevTag: "0m",
    lon: 31.68,
    lat: 30.26,
    sFrac: 0.0,
    elevM: 0,
    side: "left",
    dy: 6,
  },
  {
    id: "red-sea",
    label: "Red Sea Crossing",
    elevTag: "-90m",
    lon: 32.54,
    lat: 29.85,
    sFrac: 0.22,
    elevM: -90,
    side: "left",
    dy: 6,
  },
  {
    id: "marah",
    label: "Marah",
    elevTag: "+110m",
    lon: 32.94,
    lat: 29.38,
    sFrac: 0.42,
    elevM: 110,
    side: "right",
    dy: 4,
  },
  {
    id: "elim",
    label: "Elim",
    elevTag: "+240m",
    lon: 33.2,
    lat: 29.04,
    sFrac: 0.58,
    elevM: 240,
    side: "left",
    dy: 6,
  },
  {
    id: "rephidim",
    label: "Rephidim",
    elevTag: "+820m",
    lon: 33.63,
    lat: 28.73,
    sFrac: 0.79,
    elevM: 820,
    side: "left",
    dy: 8,
  },
  {
    id: "sinai",
    label: "Mt. Sinai (Horeb)",
    elevTag: "+2,285m",
    lon: 33.97,
    lat: 28.54,
    sFrac: 1.0,
    elevM: 2285,
    side: "right",
    dy: 8,
  },
];

// High-precision geographic lon/lat outlines for Gulf of Suez & Gulf of Aqaba marine trenches
// projected through the exact same d3-geo Mercator projection to enrich 110m coastline detail
const GULF_OF_SUEZ_LONLAT: [number, number][] = [
  [32.52, 29.96],
  [32.64, 29.62],
  [32.82, 29.18],
  [33.14, 28.62],
  [33.54, 28.08],
  [33.92, 27.68],
  [34.18, 27.52],
  [33.76, 27.54],
  [33.36, 27.94],
  [32.96, 28.48],
  [32.64, 29.06],
  [32.45, 29.58],
  [32.42, 29.92],
];

const GULF_OF_AQABA_LONLAT: [number, number][] = [
  [34.96, 29.54],
  [35.02, 29.26],
  [34.88, 28.76],
  [34.68, 28.22],
  [34.45, 27.88],
  [34.26, 27.62],
  [34.34, 28.02],
  [34.52, 28.52],
  [34.72, 29.04],
  [34.86, 29.48],
];

const HYPSOMETRIC_COLORS = [
  "#E7DAC2",
  "#E2D1B4",
  "#DCC6A4",
  "#D5BA93",
  "#CEAE82",
  "#C79F70",
  "#C39262",
  "#BA8759",
  "#B17D51",
  "#A87249",
  "#9F6842",
  "#965F3D",
  "#8F5939",
  "#8B5537",
] as const;

interface ElevProfilePoint {
  s: number;
  x: number;
  y: number;
  elevM: number;
}

function sampleExodusElevation(s: number): number {
  // Smooth continuous geological transect from 0m Goshen -> -90m Red Sea trench -> +820m plateau -> +2,285m Horeb
  const anchors: [number, number][] = [
    [0.0, 0],
    [0.11, -18],
    [0.22, -90],
    [0.31, -12],
    [0.42, 110],
    [0.58, 240],
    [0.7, 540],
    [0.79, 820],
    [0.89, 1490],
    [1.0, 2285],
  ];
  let idx = 0;
  while (idx < anchors.length - 2 && s > anchors[idx + 1][0]) {
    idx++;
  }
  const [s0, e0] = anchors[idx];
  const [s1, e1] = anchors[idx + 1];
  const localT = clamp01((s - s0) / Math.max(0.0001, s1 - s0));
  const smooth = localT * localT * (3 - 2 * localT);
  const base = e0 + (e1 - e0) * smooth;
  const microRelief =
    s > 0.03 && s < 0.98
      ? noise2D("sinai-transect", s * 9.4, 0.35) * (35 + Math.max(0, base) * 0.045)
      : 0;
  return base + microRelief;
}

export const Map28SinaiTopographicExodus: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–1.2s: 14 hypsometric elevation contours peel up from desert plain to +2,285m summit
  const contourPhase = clamp01(sec / 1.2);

  // 0.8–2.8s: Beaten-gold route & bottom d3-shape elevation cross-section advance 1:1
  const routeProgress = easeInOutCubic(clamp01((sec - 0.8) / 2.0));

  const {
    landPaths,
    suezPaths,
    aqabaPaths,
    hypsometricRings,
    projectedStops,
    routeD,
    graticuleLines,
  } = React.useMemo(() => {
    const proj = geoMercator()
      .center([33.6, 29.1])
      .scale(5400)
      .translate([975, 362]);

    const pathGen = geoPath(proj);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const countries = feature(worldAtlas as any, (worldAtlas as any).objects.countries) as any;
    const lands: string[] = (countries.features ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f: any) => pathGen(f) ?? "")
      .filter(Boolean);

    const closedCurve = line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(curveCatmullRom.alpha(0.5));

    // Build 4 nested bathymetric contour polygons for Gulf of Suez & Gulf of Aqaba
    const buildBathymetryTiers = (coords: [number, number][]) => {
      const projPts = coords.map((c) => proj(c) ?? [975, 362]);
      const cx = projPts.reduce((acc, p) => acc + p[0], 0) / projPts.length;
      const cy = projPts.reduce((acc, p) => acc + p[1], 0) / projPts.length;
      return [1.0, 0.78, 0.56, 0.34].map((scaleF) => {
        const scaled: [number, number][] = projPts.map(([px, py]) => [
          cx + (px - cx) * scaleF,
          cy + (py - cy) * scaleF,
        ]);
        return `${closedCurve(scaled) ?? ""} Z`;
      });
    };

    const suez = buildBathymetryTiers(GULF_OF_SUEZ_LONLAT);
    const aqaba = buildBathymetryTiers(GULF_OF_AQABA_LONLAT);

    // Build 14 deterministic @remotion/noise hypsometric elevation contour rings over Sinai
    // drifting from wide El-Tih plateau [33.68, 29.18] south-southeast onto Jebel Musa [33.97, 28.54]
    const rings: { d: string; fill: string; isMajor: boolean; tier: number }[] = [];
    for (let tier = 0; tier < 14; tier++) {
      const frac = tier / 13;
      const cLon = 33.66 + frac * 0.31;
      const cLat = 29.22 - frac * 0.68;
      const rLon = 0.82 * Math.pow(1 - frac * 0.86, 1.08) + 0.055;
      const rLat = 0.98 * Math.pow(1 - frac * 0.86, 1.12) + 0.05;
      const samples = 44;
      const ringPts: [number, number][] = [];

      for (let i = 0; i < samples; i++) {
        const theta = (i / samples) * TAU;
        // Triangular Sinai peninsula taper toward southern Ras Mohammed apex
        const southTaper = Math.sin(theta) < 0 ? 1 - 0.32 * Math.abs(Math.sin(theta)) : 1;
        const n1 = noise2D(`sinai-c1-${tier}`, Math.cos(theta) * 1.7, Math.sin(theta) * 1.7);
        const n2 = noise2D("sinai-ridge", Math.cos(theta) * 3.2 + tier * 0.18, Math.sin(theta) * 3.2);
        const warp = 1 + n1 * 0.22 + n2 * 0.09;
        const lon = cLon + Math.cos(theta) * rLon * southTaper * warp;
        const lat = cLat + Math.sin(theta) * rLat * warp;
        const [px, py] = proj([lon, lat]) ?? [975, 362];
        ringPts.push([px, py]);
      }

      rings.push({
        d: `${closedCurve(ringPts) ?? ""} Z`,
        fill: HYPSOMETRIC_COLORS[tier],
        isMajor: tier % 3 === 0 || tier === 13,
        tier,
      });
    }

    // Project the 6 Exodus route stops & smooth beaten-gold Catmull-Rom path
    const stopsProj = EXODUS_STOPS.map((st) => {
      const [x, y] = proj([st.lon, st.lat]) ?? [975, 362];
      return { ...st, x, y };
    });

    const routeGen = line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(curveCatmullRom.alpha(0.5));
    const rPath =
      routeGen(stopsProj.map((s) => [s.x, s.y] as [number, number])) ?? "";

    // Survey latitude/longitude graticule lines across full 1900×700 wall
    const grats: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let lon = 24; lon <= 43; lon += 1) {
      const [gx] = proj([lon, 29.1]) ?? [0, 0];
      if (gx >= 0 && gx <= WALL_W) {
        grats.push({ x1: gx, y1: 0, x2: gx, y2: WALL_H });
      }
    }
    for (let lat = 26; lat <= 32; lat += 1) {
      const [, gy] = proj([33.6, lat]) ?? [0, 0];
      if (gy >= 0 && gy <= WALL_H) {
        grats.push({ x1: 0, y1: gy, x2: WALL_W, y2: gy });
      }
    }

    return {
      landPaths: lands,
      suezPaths: suez,
      aqabaPaths: aqaba,
      hypsometricRings: rings,
      projectedStops: stopsProj,
      routeD: rPath,
      graticuleLines: grats,
    };
  }, []);

  // ── Bottom SafeBox Elevation Cross-Section Profile Card Geometry (996 × 125px) ──
  const CARD_W = 996;
  const CARD_H = 125;
  const CHART_X0 = 30;
  const CHART_X1 = CARD_W - 34;
  const CHART_W = CHART_X1 - CHART_X0;
  const CHART_TOP = 18;
  const CHART_BOT = 84;

  const elevToY = (elevM: number) => {
    // Map [-220m .. +2450m] -> [CHART_BOT .. CHART_TOP]
    const norm = (elevM - -220) / (2450 - -220);
    return CHART_BOT - clamp01(norm) * (CHART_BOT - CHART_TOP);
  };
  const seaLevelY = elevToY(0);

  const { profileAreaD, profileLineD, seabedTrenchD, profileSamples } = React.useMemo(() => {
    const N = 72;
    const pts: ElevProfilePoint[] = Array.from({ length: N + 1 }, (_, i) => {
      const s = i / N;
      const elevM = sampleExodusElevation(s);
      return {
        s,
        x: CHART_X0 + s * CHART_W,
        y: elevToY(elevM),
        elevM,
      };
    });

    const areaGen = area<ElevProfilePoint>()
      .x((d) => d.x)
      .y0(CHART_BOT)
      .y1((d) => d.y)
      .curve(curveMonotoneX);

    const lineGen = line<ElevProfilePoint>()
      .x((d) => d.x)
      .y((d) => d.y)
      .curve(curveMonotoneX);

    const trenchPts = pts.filter((p) => p.s >= 0.06 && p.s <= 0.36);
    const trenchGen = area<ElevProfilePoint>()
      .x((d) => d.x)
      .y0(seaLevelY)
      .y1((d) => Math.max(seaLevelY, d.y))
      .curve(curveMonotoneX);

    return {
      profileAreaD: areaGen(pts) ?? "",
      profileLineD: lineGen(pts) ?? "",
      seabedTrenchD: trenchGen(trenchPts) ?? "",
      profileSamples: pts,
    };
  }, [CHART_W, seaLevelY]);

  // Live 1:1 synchronized cursor along the elevation cross-section
  const cursorIdx = Math.min(
    profileSamples.length - 1,
    Math.round(routeProgress * (profileSamples.length - 1))
  );
  const cursorPt = profileSamples[cursorIdx];

  const profileClipId = `${uid}-sinai-profile-clip`;
  const profileGradId = `${uid}-sinai-profile-grad`;
  const landClipId = `${uid}-sinai-land-clip`;

  const profileMilestones = [
    { label: "Goshen 0m", s: 0.0, align: "start" as const },
    { label: "Seabed -90m", s: 0.24, align: "middle" as const },
    { label: "Plateau +820m", s: 0.68, align: "middle" as const },
    { label: "Horeb +2,285m", s: 1.0, align: "end" as const },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: MAP28_PALETTE.bathymetryTeal,
        overflow: "hidden",
      }}
    >
      {/* 2D Full-Wall Hypsometric Topographic Survey Map (1900 × 700) */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <clipPath id={landClipId}>
            {landPaths.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </clipPath>
        </defs>

        {/* Marine Bathymetry Base & Concentric Seabed Isolines in Red Sea / Mediterranean */}
        <rect width={WALL_W} height={WALL_H} fill={MAP28_PALETTE.bathymetryDeep} />
        {landPaths.map((d, i) => (
          <path
            key={`shelf-outer-${i}`}
            d={d}
            fill="none"
            stroke={MAP28_PALETTE.bathymetryShelf}
            strokeWidth={34}
            strokeLinejoin="round"
            opacity={0.55}
          />
        ))}
        {landPaths.map((d, i) => (
          <path
            key={`shelf-inner-${i}`}
            d={d}
            fill="none"
            stroke={MAP28_PALETTE.bathymetryTeal}
            strokeWidth={16}
            strokeLinejoin="round"
            opacity={0.85}
          />
        ))}

        {/* Survey Landmasses (#E7DAC2 Survey Sand) */}
        {landPaths.map((d, i) => (
          <path
            key={`land-${i}`}
            d={d}
            fill={MAP28_PALETTE.surveySand}
            stroke={MAP28_PALETTE.surveyInk}
            strokeWidth={1.5}
            strokeOpacity={0.62}
          />
        ))}

        {/* Enriched Gulf of Suez & Gulf of Aqaba Bathymetric Contours (-50m .. -450m) */}
        {[suezPaths, aqabaPaths].map((gulfTiers, gIdx) =>
          gulfTiers.map((d, tIdx) => {
            const fills = [
              MAP28_PALETTE.bathymetryShelf,
              MAP28_PALETTE.bathymetryTeal,
              "#244D56",
              MAP28_PALETTE.bathymetryDeep,
            ];
            return (
              <path
                key={`gulf-${gIdx}-${tIdx}`}
                d={d}
                fill={fills[tIdx]}
                stroke={MAP28_PALETTE.surveyInk}
                strokeWidth={tIdx === 0 ? 1.3 : 0.75}
                strokeOpacity={tIdx === 0 ? 0.6 : 0.28}
              />
            );
          })
        )}

        {/* 14 Procedural Hypsometric Elevation Contour Rings Peeling Up (0–1.2s) */}
        <g>
          {hypsometricRings.map((ring) => {
            const localP = easeOutCubic(
              clamp01((contourPhase - ring.tier * 0.045) / 0.42)
            );
            if (localP <= 0.01) return null;
            return (
              <g
                key={`hyp-${ring.tier}`}
                transform={`translate(0 ${((1 - localP) * 8).toFixed(2)})`}
                opacity={localP}
              >
                <path
                  d={ring.d}
                  fill={ring.fill}
                  fillOpacity={0.92}
                  stroke={MAP28_PALETTE.surveyInk}
                  strokeWidth={ring.isMajor ? 1.25 : 0.7}
                  strokeOpacity={ring.isMajor ? 0.48 : 0.24}
                />
              </g>
            );
          })}
        </g>

        {/* Outer-Wing Regional Relief Contour Lines (Pure Topographic Texture, Zero Wing Text) */}
        <g opacity={0.22 * contourPhase}>
          {[0, 1, 2, 3, 4].map((k) => {
            const rx = 140 + k * 42;
            const ry = 85 + k * 28;
            return (
              <React.Fragment key={`wing-topo-${k}`}>
                <ellipse
                  cx={240}
                  cy={390}
                  rx={rx}
                  ry={ry}
                  fill="none"
                  stroke={MAP28_PALETTE.surveyInk}
                  strokeWidth={0.9}
                  strokeDasharray={k % 2 === 0 ? undefined : "6 4"}
                />
                <ellipse
                  cx={1665}
                  cy={330}
                  rx={rx * 1.05}
                  ry={ry * 1.15}
                  fill="none"
                  stroke={MAP28_PALETTE.surveyInk}
                  strokeWidth={0.9}
                />
              </React.Fragment>
            );
          })}
        </g>

        {/* Fine Survey Graticule & Border Ticks */}
        <g>
          {graticuleLines.map((gl, i) => (
            <line
              key={`grat-${i}`}
              x1={gl.x1}
              y1={gl.y1}
              x2={gl.x2}
              y2={gl.y2}
              stroke={MAP28_PALETTE.surveyInk}
              strokeWidth={0.75}
              opacity={0.14}
            />
          ))}
        </g>

        {/* Beaten-Gold Exodus Route (#231D18 Outer Casing + #E6B84C 4.5px Gold Core + Head Spark) */}
        <DrawPath
          d={routeD}
          progress={routeProgress}
          stroke={MAP28_PALETTE.surveyInk}
          strokeWidth={7.4}
          opacity={0.78}
        />
        <DrawPath
          d={routeD}
          progress={routeProgress}
          stroke={MAP28_PALETTE.beatenGold}
          strokeWidth={4.5}
          spark
          sparkColor={MAP28_PALETTE.warmSpark}
        />

        {/* Camp Pins & >= 22px Toponym Labels Strictly Inside SafeBox (x ∈ [550, 1340], y ∈ [222, 456]) */}
        {projectedStops.map((st, idx) => {
          const revealP = easeOutCubic(
            clamp01((routeProgress - st.sFrac * 0.92) * 5.5)
          );
          if (revealP <= 0.01) return null;
          const isSummit = idx === projectedStops.length - 1;
          const isOrigin = idx === 0;
          const pulse = 1 + 0.16 * Math.sin(TAU * t * 2 + idx);
          const dx = st.side === "left" ? -15 : 16;
          const anchor = st.side === "left" ? "end" : "start";

          return (
            <g
              key={st.id}
              transform={`translate(${st.x.toFixed(1)} ${st.y.toFixed(1)})`}
              opacity={revealP}
            >
              <circle
                r={(isSummit ? 15 : 10.5) * pulse}
                fill={MAP28_PALETTE.beatenGold}
                opacity={0.28}
              />
              <circle
                r={isSummit ? 6.5 : isOrigin ? 5.8 : 4.8}
                fill={MAP28_PALETTE.beatenGold}
                stroke={MAP28_PALETTE.surveyInk}
                strokeWidth={2.2}
              />
              {/* Crisp Haloed Survey Toponym >= 22px */}
              <text
                x={dx}
                y={st.dy}
                textAnchor={anchor}
                stroke={MAP28_PALETTE.surveySand}
                strokeWidth={5}
                strokeLinejoin="round"
                paintOrder="stroke"
                fill={MAP28_PALETTE.surveyInk}
                style={{
                  fontFamily: FOUNDRY_FONTS.SWITZER,
                  fontStyle: "italic",
                  fontVariationSettings: `"wght" ${isSummit ? 680 : 560}`,
                  fontSize: 22,
                }}
              >
                {st.label}{" "}
                <tspan
                  style={{
                    fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                    fontStyle: "normal",
                    fontSize: 16,
                    fontWeight: 600,
                  }}
                  fill={isSummit ? MAP28_PALETTE.graniteMassif : MAP28_PALETTE.surveyInk}
                >
                  {st.elevTag}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>

      {/* SafeBox Overlay: Top Cartographic Title Block & Bottom Synchronized Elevation Cross-Section */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "center",
          padding: "2px 0",
        }}
      >
        {/* Top Cartographic Title Cartouche (y ∈ [72, 196]) */}
        <div
          style={{
            width: "100%",
            padding: "12px 26px 14px",
            borderRadius: 10,
            background: "rgba(231, 218, 194, 0.9)",
            border: "1.5px solid rgba(35, 29, 24, 0.36)",
            boxShadow: "0 10px 28px rgba(35, 29, 24, 0.16)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <KerningSettle delay={0} duration={22} fromEm={0.22} toEm={0.15}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                color: MAP28_PALETTE.graniteMassif,
                textTransform: "uppercase",
                marginBottom: 4,
              }}
            >
              EXODUS 13–19 · HYPSOMETRIC SURVEY · +2,285M
            </div>
          </KerningSettle>

          <BaselineGlide delay={6} duration={24}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.FRAUNCES,
                fontVariationSettings: '"opsz" 72, "wght" 630',
                fontSize: 54,
                lineHeight: 1.04,
                letterSpacing: "-0.015em",
                color: MAP28_PALETTE.surveyInk,
                marginBottom: 4,
              }}
            >
              “Through the Wilderness to Horeb”
            </div>
          </BaselineGlide>

          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 460',
              fontSize: 22,
              lineHeight: 1.15,
              color: MAP28_PALETTE.surveyInk,
              opacity: 0.84,
            }}
          >
            From Goshen across the Red Sea bathymetry trench to the granite summit of Sinai
          </div>
        </div>

        {/* Bottom 1:1 Synchronized d3-shape Elevation Cross-Section Profile Card (height: 125px) */}
        <div
          style={{
            width: CARD_W,
            height: CARD_H,
            borderRadius: 10,
            background: "rgba(231, 218, 194, 0.93)",
            border: "1.5px solid rgba(35, 29, 24, 0.42)",
            boxShadow: "0 10px 26px rgba(35, 29, 24, 0.18)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <svg width={CARD_W} height={CARD_H}>
            <defs>
              <clipPath id={profileClipId}>
                <rect
                  x={CHART_X0}
                  y={0}
                  width={CHART_W * routeProgress}
                  height={CARD_H}
                />
              </clipPath>
              <linearGradient id={profileGradId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={MAP28_PALETTE.plateauOchre} stopOpacity={0.48} />
                <stop offset="65%" stopColor={MAP28_PALETTE.plateauOchre} stopOpacity={0.72} />
                <stop offset="100%" stopColor={MAP28_PALETTE.graniteMassif} stopOpacity={0.88} />
              </linearGradient>
            </defs>

            {/* Sea-level 0m & +1,500m horizontal survey datum hairlines */}
            <line
              x1={CHART_X0}
              y1={seaLevelY}
              x2={CHART_X1}
              y2={seaLevelY}
              stroke={MAP28_PALETTE.bathymetryTeal}
              strokeWidth={1.1}
              strokeDasharray="4 4"
              opacity={0.62}
            />
            <line
              x1={CHART_X0}
              y1={elevToY(1500)}
              x2={CHART_X1}
              y2={elevToY(1500)}
              stroke={MAP28_PALETTE.surveyInk}
              strokeWidth={0.8}
              strokeDasharray="2 5"
              opacity={0.28}
            />
            <line
              x1={CHART_X0}
              y1={CHART_BOT}
              x2={CHART_X1}
              y2={CHART_BOT}
              stroke={MAP28_PALETTE.surveyInk}
              strokeWidth={1.2}
              opacity={0.5}
            />

            {/* Unrevealed ghost transect outline */}
            <path
              d={profileLineD}
              fill="none"
              stroke={MAP28_PALETTE.surveyInk}
              strokeWidth={1.2}
              strokeDasharray="3 4"
              opacity={0.28}
            />

            {/* 1:1 Synchronized Progressive Hypsometric Area, Bathymetry Trench & Gold Crest */}
            <g clipPath={`url(#${profileClipId})`}>
              <path d={profileAreaD} fill={`url(#${profileGradId})`} />
              <path
                d={seabedTrenchD}
                fill={MAP28_PALETTE.bathymetryTeal}
                opacity={0.68}
              />
              <path
                d={profileLineD}
                fill="none"
                stroke={MAP28_PALETTE.surveyInk}
                strokeWidth={5.2}
                opacity={0.75}
              />
              <path
                d={profileLineD}
                fill="none"
                stroke={MAP28_PALETTE.beatenGold}
                strokeWidth={3.2}
              />
            </g>

            {/* Live Tracking Elevation Cursor Bead */}
            {routeProgress > 0.005 && cursorPt && (
              <g>
                <line
                  x1={cursorPt.x}
                  y1={CHART_TOP - 4}
                  x2={cursorPt.x}
                  y2={CHART_BOT}
                  stroke={MAP28_PALETTE.graniteMassif}
                  strokeWidth={1.2}
                  strokeDasharray="2 3"
                  opacity={0.75}
                />
                <circle
                  cx={cursorPt.x}
                  cy={cursorPt.y}
                  r={5.5}
                  fill={MAP28_PALETTE.beatenGold}
                  stroke={MAP28_PALETTE.surveyInk}
                  strokeWidth={2}
                />
              </g>
            )}

            {/* Bottom Milestone Labels (>= 22px floor strictly preserved!) */}
            {profileMilestones.map((ms) => {
              const mx = CHART_X0 + ms.s * CHART_W;
              const active = routeProgress >= ms.s - 0.02;
              return (
                <text
                  key={ms.label}
                  x={mx}
                  y={113}
                  textAnchor={ms.align}
                  fill={
                    active
                      ? MAP28_PALETTE.surveyInk
                      : "rgba(35, 29, 24, 0.48)"
                  }
                  style={{
                    fontFamily: FOUNDRY_FONTS.SWITZER,
                    fontVariationSettings: `"wght" ${active ? 640 : 480}`,
                    fontSize: 22,
                  }}
                >
                  {ms.label}
                </text>
              );
            })}
          </svg>
        </div>
      </SafeBox>

      <PaperPrintOverlay opacity={0.08} vignette={0.2} />
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #29 · MAP-29-Tabernacle-Cubit-Cutaway-CAD
// Exodus 25:8 / Hebrews 9:1–12 ("The Architecture of God's Presence")
// Beaux-Arts measured architectural plan of the Mosaic Tabernacle:
// Upper SafeBox title cartouche (Cabinet wght 700 52px + RTL Hebrew קֹדֶשׁ הַקֳּדָשִׁים);
// Lower SafeBox exact 2:1 (100 × 50 cubits = 640 × 320px centered at x=950, y=414)
// Courtyard perimeter with 60 bronze pillar ticks drafted 0–1.1s via low-roughness
// (0.35) roughjs + evolvePath, East Gate woven triad screen (right = East!),
// Brazen Altar, Bronze Laver, and 30 × 10 cubit Sanctuary tent (#7E4628 acacia)
// divided 20:10 into Holy Place (Menorah, Showbread, Incense) & Holy of Holies
// (Veil Triad + golden Ark & Mercy Seat with Shekinah glow), illuminating
// progressively East-to-West (1.0–2.8s) with non-overlapping Gambetta 24px callouts.
// ═══════════════════════════════════════════════════════════════════════════════

const MAP29_PALETTE = {
  vellum: "#F5F2E9",
  vellumGrid: "#E2DDD0",
  graphite: "#252729",
  acacia: "#7E4628",
  bronze: "#B68239",
  veilBlue: "#274175",
  veilPurple: "#632B5D",
  veilScarlet: "#A62B2A",
  mercyGold: "#D9A438",
} as const;

export const Map29TabernacleCubitCutawayCAD: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–1.1s: Low-roughness (0.35) roughjs CAD drafting of courtyard & sanctuary walls
  const draftP = easeOutCubic(clamp01(sec / 1.1));

  // 1.0–2.8s: East-to-West sacred illumination along the priestly approach
  const zoneEastCourtP = easeOutCubic(clamp01((sec - 0.95) / 0.55)); // East Gate, Altar, Laver
  const zoneHolyPlaceP = easeOutCubic(clamp01((sec - 1.4) / 0.6)); // Acacia Sanctuary, Menorah, Showbread, Incense
  const zoneVeilP = easeOutCubic(clamp01((sec - 1.8) / 0.55)); // Inner Veil Triad
  const zoneShekinahP = easeOutExpo(clamp01((sec - 2.05) / 0.75)); // Holy of Holies Ark & Mercy Seat

  const pulse = 0.5 + 0.5 * Math.sin(TAU * t);

  // Exact 2:1 (100 × 50 cubits) geometry at 1 cubit = 6.4px -> 640 × 320px centered at (950, 414)
  const CX = 950;
  const CY = 414;
  const COURT_W = 640; // 100 cubits
  const COURT_H = 320; // 50 cubits
  const COURT_X0 = CX - COURT_W / 2; // 630 (West)
  const COURT_X1 = CX + COURT_W / 2; // 1270 (East!)
  const COURT_Y0 = CY - COURT_H / 2; // 254 (North)
  const COURT_Y1 = CY + COURT_H / 2; // 574 (South)

  // East Gate = 20 cubits (128px) centered on the East courtyard screen (x = 1270)
  const GATE_Y0 = CY - 64; // 350
  const GATE_Y1 = CY + 64; // 478

  // 30 × 10 cubits Sanctuary Tent (inner chamber 210 × 70px at enlarged architectural detail scale
  // preserving exact 3:1 = 30:10 proportion and exact 20:10 = 140:70 division!)
  const TENT_W = 210;
  const TENT_H = 70;
  const TENT_X0 = 740; // West rear wall
  const TENT_X1 = TENT_X0 + TENT_W; // 950 East entrance screen
  const TENT_Y0 = CY - TENT_H / 2; // 379
  const TENT_Y1 = CY + TENT_H / 2; // 449
  const VEIL_X = TENT_X0 + 70; // 810 -> Holy of Holies = 70×70 (10×10 cubits), Holy Place = 140×70 (20×10 cubits)!

  // Furniture coordinates along East-to-West sacred axis
  const ALTAR_X = 1136;
  const ALTAR_Y = CY;
  const LAVER_X = 1030;
  const LAVER_Y = CY;
  const SHOWBREAD_X = 886;
  const SHOWBREAD_Y = TENT_Y0 + 16; // North wall of Holy Place
  const MENORAH_X = 886;
  const MENORAH_Y = TENT_Y1 - 16; // South wall of Holy Place
  const INCENSE_X = VEIL_X + 22; // 832 Directly before the Veil
  const INCENSE_Y = CY;
  const ARK_X = TENT_X0 + 34; // 774 Center of Holy of Holies
  const ARK_Y = CY;

  // Precompute deterministic low-roughness (0.35) roughjs architectural CAD strokes + 60 bronze pillars
  const { roughCourtPaths, roughTentPaths, sixtyPillars } = React.useMemo(() => {
    const gen = rough.generator();
    const cadOpts = {
      seed: 2901,
      roughness: 0.35,
      bowing: 0.4,
      stroke: MAP29_PALETTE.graphite,
      strokeWidth: 1.7,
    };

    // Draft East-to-West so evolvePath sweeps naturally from East Gate toward Holy of Holies
    const northWall = gen.line(COURT_X1, COURT_Y0, COURT_X0, COURT_Y0, { ...cadOpts, seed: 2902 });
    const southWall = gen.line(COURT_X1, COURT_Y1, COURT_X0, COURT_Y1, { ...cadOpts, seed: 2903 });
    const westWall = gen.line(COURT_X0, COURT_Y0, COURT_X0, COURT_Y1, { ...cadOpts, seed: 2904 });
    const eastTop = gen.line(COURT_X1, COURT_Y0, COURT_X1, GATE_Y0, { ...cadOpts, seed: 2905 });
    const eastBot = gen.line(COURT_X1, GATE_Y1, COURT_X1, COURT_Y1, { ...cadOpts, seed: 2906 });

    const cPaths = [northWall, southWall, westWall, eastTop, eastBot].flatMap((d) =>
      gen.toPaths(d).map((p) => p.d)
    );

    const tentRect = gen.rectangle(TENT_X0 - 5, TENT_Y0 - 5, TENT_W + 10, TENT_H + 10, {
      ...cadOpts,
      seed: 2910,
      stroke: MAP29_PALETTE.acacia,
      strokeWidth: 2.2,
    });
    const tPaths = gen.toPaths(tentRect).map((p) => p.d);

    // Exact 60 Courtyard Bronze Pillars (Exodus 27:9–16: 20 North + 20 South + 10 West + 10 East = 60!)
    const pillars: { x: number; y: number; eastFrac: number }[] = [];
    // 20 North pillars + 20 South pillars
    for (let i = 0; i < 20; i++) {
      const px = COURT_X0 + (COURT_W * (i + 0.5)) / 20;
      const ef = (COURT_X1 - px) / COURT_W;
      pillars.push({ x: px, y: COURT_Y0, eastFrac: ef });
      pillars.push({ x: px, y: COURT_Y1, eastFrac: ef });
    }
    // 10 West pillars + 10 East pillars
    for (let j = 0; j < 10; j++) {
      const py = COURT_Y0 + (COURT_H * (j + 0.5)) / 10;
      pillars.push({ x: COURT_X0, y: py, eastFrac: 1.0 });
      pillars.push({ x: COURT_X1, y: py, eastFrac: 0.0 });
    }

    return {
      roughCourtPaths: cPaths,
      roughTentPaths: tPaths,
      sixtyPillars: pillars,
    };
  }, [COURT_X0, COURT_X1, COURT_Y0, COURT_Y1, GATE_Y0, GATE_Y1, TENT_X0, TENT_Y0]);

  const shekinahGradId = `${uid}-shekinah-glow`;
  const menorahGradId = `${uid}-menorah-glow`;
  const altarGradId = `${uid}-altar-glow`;

  // 7 Non-Overlapping, Non-Crossing Orthogonal Beaux-Arts Callouts Strictly Inside SafeBox
  const callouts = [
    {
      label: "Brazen Altar",
      tx: 1292,
      ty: 318,
      anchor: "start" as const,
      leader: `M 1284 311 L ${ALTAR_X} 311 L ${ALTAR_X} ${ALTAR_Y - 24}`,
      p: zoneEastCourtP,
      accent: MAP29_PALETTE.bronze,
    },
    {
      label: "East Gate",
      tx: 1292,
      ty: 421,
      anchor: "start" as const,
      leader: `M 1284 414 L ${COURT_X1 + 6} 414`,
      p: zoneEastCourtP,
      accent: MAP29_PALETTE.veilPurple,
    },
    {
      label: "Bronze Laver",
      tx: 1292,
      ty: 520,
      anchor: "start" as const,
      leader: `M 1284 513 L ${LAVER_X} 513 L ${LAVER_X} ${LAVER_Y + 20}`,
      p: zoneEastCourtP,
      accent: MAP29_PALETTE.bronze,
    },
    {
      label: "Holy Place",
      tx: 896,
      ty: 318,
      anchor: "middle" as const,
      leader: `M 896 326 L 896 ${TENT_Y0 - 8}`,
      p: zoneHolyPlaceP,
      accent: MAP29_PALETTE.acacia,
    },
    {
      label: "Golden Menorah",
      tx: 608,
      ty: 520,
      anchor: "end" as const,
      leader: `M 616 513 L ${MENORAH_X} 513 L ${MENORAH_X} ${MENORAH_Y + 18}`,
      p: zoneHolyPlaceP,
      accent: MAP29_PALETTE.mercyGold,
    },
    {
      label: "Veil Triad",
      tx: 608,
      ty: 318,
      anchor: "end" as const,
      leader: `M 616 311 L ${VEIL_X} 311 L ${VEIL_X} ${TENT_Y0 - 8}`,
      p: zoneVeilP,
      accent: MAP29_PALETTE.veilScarlet,
    },
    {
      label: "Mercy Seat",
      tx: 608,
      ty: 421,
      anchor: "end" as const,
      leader: `M 616 414 L ${TENT_X0 - 9} 414`,
      p: zoneShekinahP,
      accent: MAP29_PALETTE.mercyGold,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: MAP29_PALETTE.vellum,
        overflow: "hidden",
      }}
    >
      {/* Full-Wall Beaux-Arts Architectural Drafting Canvas */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <radialGradient id={shekinahGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MAP29_PALETTE.mercyGold} stopOpacity={0.76} />
            <stop offset="45%" stopColor={MAP29_PALETTE.mercyGold} stopOpacity={0.28} />
            <stop offset="100%" stopColor={MAP29_PALETTE.mercyGold} stopOpacity={0} />
          </radialGradient>
          <radialGradient id={menorahGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MAP29_PALETTE.mercyGold} stopOpacity={0.55} />
            <stop offset="100%" stopColor={MAP29_PALETTE.mercyGold} stopOpacity={0} />
          </radialGradient>
          <radialGradient id={altarGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MAP29_PALETTE.bronze} stopOpacity={0.44} />
            <stop offset="100%" stopColor={MAP29_PALETTE.bronze} stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* Fine Beaux-Arts Modular Cubit Drafting Grid (32px = 5 cubits) */}
        <g opacity={0.45}>
          {Array.from({ length: 60 }, (_, i) => (
            <line
              key={`vg-${i}`}
              x1={i * 32}
              y1={0}
              x2={i * 32}
              y2={WALL_H}
              stroke={MAP29_PALETTE.vellumGrid}
              strokeWidth={i % 4 === 0 ? 1.15 : 0.65}
            />
          ))}
          {Array.from({ length: 23 }, (_, j) => (
            <line
              key={`hg-${j}`}
              x1={0}
              y1={j * 32}
              x2={WALL_W}
              y2={j * 32}
              stroke={MAP29_PALETTE.vellumGrid}
              strokeWidth={j % 4 === 0 ? 1.15 : 0.65}
            />
          ))}
        </g>

        {/* Outer Architectural Sheet Border */}
        <rect
          x={36}
          y={36}
          width={WALL_W - 72}
          height={WALL_H - 72}
          fill="none"
          stroke={MAP29_PALETTE.graphite}
          strokeWidth={1.3}
          opacity={0.32 * draftP}
        />

        {/* Left Wing Ornament (x < 415): Geometric Beaux-Arts Compass Rose Pointing East (+X), Zero Text */}
        <g transform="translate(226 414)" opacity={0.62 * draftP}>
          <circle r={88} fill="none" stroke={MAP29_PALETTE.graphite} strokeWidth={1.2} />
          <circle r={78} fill="none" stroke={MAP29_PALETTE.graphite} strokeWidth={0.75} strokeDasharray="3 4" />
          <circle r={42} fill="none" stroke={MAP29_PALETTE.bronze} strokeWidth={1.0} />
          {Array.from({ length: 16 }, (_, k) => {
            const ang = (k * TAU) / 16;
            const rOut = k % 4 === 0 ? 74 : k % 2 === 0 ? 54 : 34;
            return (
              <line
                key={k}
                x1={0}
                y1={0}
                x2={Math.cos(ang) * rOut}
                y2={Math.sin(ang) * rOut}
                stroke={k === 0 ? MAP29_PALETTE.mercyGold : MAP29_PALETTE.graphite}
                strokeWidth={k === 0 ? 2.4 : k % 4 === 0 ? 1.4 : 0.75}
              />
            );
          })}
          {/* Golden East-pointing liturgical needle */}
          <polygon points="84,0 56,-8 62,0 56,8" fill={MAP29_PALETTE.mercyGold} stroke={MAP29_PALETTE.graphite} strokeWidth={1} />
          <circle r={6} fill={MAP29_PALETTE.vellum} stroke={MAP29_PALETTE.graphite} strokeWidth={1.5} />
        </g>

        {/* Right Wing Ornament (x > 1485): Stepped Graphic Cubit Scale Bar & Section Medallion, Zero Text */}
        <g transform="translate(1674 414)" opacity={0.58 * draftP}>
          <rect x={-96} y={-88} width={192} height={176} fill="none" stroke={MAP29_PALETTE.graphite} strokeWidth={1.1} />
          <rect x={-88} y={-80} width={176} height={160} fill="none" stroke={MAP29_PALETTE.bronze} strokeWidth={0.8} />
          {/* Graphic alternating cubit scale bar (5 segments × 25.6px = 20 cubits) */}
          {Array.from({ length: 5 }, (_, s) => (
            <rect
              key={s}
              x={-64 + s * 25.6}
              y={-6}
              width={25.6}
              height={12}
              fill={s % 2 === 0 ? MAP29_PALETTE.graphite : MAP29_PALETTE.vellum}
              stroke={MAP29_PALETTE.graphite}
              strokeWidth={1.1}
            />
          ))}
          <line x1={-64} y1={-36} x2={64} y2={-36} stroke={MAP29_PALETTE.acacia} strokeWidth={1.4} />
          <line x1={-64} y1={36} x2={64} y2={36} stroke={MAP29_PALETTE.acacia} strokeWidth={1.4} />
          <circle cx={0} cy={-36} r={5} fill={MAP29_PALETTE.mercyGold} />
          <circle cx={0} cy={36} r={5} fill={MAP29_PALETTE.bronze} />
        </g>

        {/* ── Measured 100 × 50 Cubit Tabernacle Courtyard & Sanctuary Plan (Centered at 950, 414) ── */}
        {/* Warm Vellum Courtyard Floor Tint & Priestly Approach Axis */}
        <rect
          x={COURT_X0}
          y={COURT_Y0}
          width={COURT_W}
          height={COURT_H}
          fill="rgba(226, 217, 198, 0.36)"
          opacity={draftP}
        />
        <line
          x1={COURT_X1 + 22}
          y1={CY}
          x2={COURT_X0 - 18}
          y2={CY}
          stroke={MAP29_PALETTE.graphite}
          strokeWidth={0.9}
          strokeDasharray="6 5"
          opacity={0.35 * draftP}
        />

        {/* RoughJS (0.35 low-roughness) Courtyard Linen Perimeter Drafting East-to-West */}
        {roughCourtPaths.map((d, i) => {
          const ev = evolvePath(clamp01((draftP - i * 0.06) / 0.72), d);
          return (
            <path
              key={`rc-${i}`}
              d={d}
              fill="none"
              stroke={MAP29_PALETTE.graphite}
              strokeWidth={1.9}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}

        {/* 60 Courtyard Bronze Pillars & Silver/Bronze Sockets */}
        {sixtyPillars.map((pl, idx) => {
          const pReveal = clamp01((draftP - pl.eastFrac * 0.45) / 0.55);
          if (pReveal <= 0.01) return null;
          return (
            <rect
              key={`pil-${idx}`}
              x={pl.x - 3.2}
              y={pl.y - 3.2}
              width={6.4}
              height={6.4}
              fill={MAP29_PALETTE.bronze}
              stroke={MAP29_PALETTE.graphite}
              strokeWidth={1}
              opacity={pReveal}
            />
          );
        })}

        {/* East Gate Woven Triad Screen (20 cubits on Right/East Wall: Blue, Purple, Scarlet) */}
        <g opacity={clamp01(draftP * 0.4 + zoneEastCourtP * 0.6)}>
          {[0, 1, 2, 3, 4, 5].map((seg) => {
            const triad = [
              MAP29_PALETTE.veilBlue,
              MAP29_PALETTE.veilPurple,
              MAP29_PALETTE.veilScarlet,
            ];
            const sy = GATE_Y0 + (seg * (GATE_Y1 - GATE_Y0)) / 6;
            const sh = (GATE_Y1 - GATE_Y0) / 6 - 2;
            return (
              <rect
                key={`gate-${seg}`}
                x={COURT_X1 - 3.5}
                y={sy + 1}
                width={7}
                height={sh}
                rx={1.5}
                fill={triad[seg % 3]}
              />
            );
          })}
        </g>

        {/* Zone 1 Illumination: Brazen Altar (#B68239) & Bronze Laver */}
        <g opacity={0.25 * draftP + 0.75 * zoneEastCourtP}>
          <circle
            cx={ALTAR_X}
            cy={ALTAR_Y}
            r={44}
            fill={`url(#${altarGradId})`}
            opacity={zoneEastCourtP}
          />
          {/* Brazen Altar 5×5 cubits with 4 corner horns & bronze grate */}
          <rect
            x={ALTAR_X - 19}
            y={ALTAR_Y - 19}
            width={38}
            height={38}
            fill="rgba(182, 130, 57, 0.24)"
            stroke={MAP29_PALETTE.bronze}
            strokeWidth={2.4}
          />
          <rect
            x={ALTAR_X - 11}
            y={ALTAR_Y - 11}
            width={22}
            height={22}
            fill={MAP29_PALETTE.bronze}
            fillOpacity={0.45}
            stroke={MAP29_PALETTE.graphite}
            strokeWidth={1.1}
          />
          {[
            [-21, -21],
            [17, -21],
            [-21, 17],
            [17, 17],
          ].map(([hx, hy], k) => (
            <rect
              key={k}
              x={ALTAR_X + hx}
              y={ALTAR_Y + hy}
              width={4.5}
              height={4.5}
              fill={MAP29_PALETTE.bronze}
              stroke={MAP29_PALETTE.graphite}
              strokeWidth={0.9}
            />
          ))}

          {/* Bronze Laver concentric basin */}
          <circle
            cx={LAVER_X}
            cy={LAVER_Y}
            r={14}
            fill="rgba(182, 130, 57, 0.28)"
            stroke={MAP29_PALETTE.bronze}
            strokeWidth={2.2}
          />
          <circle
            cx={LAVER_X}
            cy={LAVER_Y}
            r={8.5}
            fill={MAP29_PALETTE.veilBlue}
            fillOpacity={0.36}
            stroke={MAP29_PALETTE.bronze}
            strokeWidth={1.2}
          />
        </g>

        {/* 30 × 10 Cubit Sanctuary Tent: Outer Tent Linen Canopy Line & Acacia Timber Board Walls */}
        <rect
          x={TENT_X0 - 16}
          y={TENT_Y0 - 16}
          width={TENT_W + 30}
          height={TENT_H + 32}
          fill="none"
          stroke={MAP29_PALETTE.acacia}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.48 * draftP}
        />

        {/* Sanctuary Interior Floor Illumination */}
        <rect
          x={VEIL_X}
          y={TENT_Y0}
          width={TENT_X1 - VEIL_X}
          height={TENT_H}
          fill="rgba(217, 164, 56, 0.14)"
          opacity={zoneHolyPlaceP}
        />
        <rect
          x={TENT_X0}
          y={TENT_Y0}
          width={VEIL_X - TENT_X0}
          height={TENT_H}
          fill="rgba(217, 164, 56, 0.26)"
          opacity={zoneShekinahP}
        />

        {/* RoughJS Acacia Timber Board Wall Frame (#7E4628) */}
        {roughTentPaths.map((d, i) => {
          const ev = evolvePath(clamp01((draftP - 0.3) / 0.7), d);
          return (
            <path
              key={`rt-${i}`}
              d={d}
              fill="none"
              stroke={MAP29_PALETTE.acacia}
              strokeWidth={2.4}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}
        {/* Solid Acacia Board Walls (North, South, West) */}
        <path
          d={`M ${TENT_X1} ${TENT_Y0} L ${TENT_X0} ${TENT_Y0} L ${TENT_X0} ${TENT_Y1} L ${TENT_X1} ${TENT_Y1}`}
          fill="none"
          stroke={MAP29_PALETTE.acacia}
          strokeWidth={5.5}
          strokeLinejoin="miter"
          opacity={clamp01(draftP * 0.5 + zoneHolyPlaceP * 0.5)}
        />
        {/* 5 Golden Entrance Pillars at Sanctuary East Door (x = TENT_X1) */}
        {[0, 1, 2, 3, 4].map((p) => (
          <circle
            key={`ep-${p}`}
            cx={TENT_X1}
            cy={TENT_Y0 + 7 + p * ((TENT_H - 14) / 4)}
            r={3.2}
            fill={MAP29_PALETTE.mercyGold}
            stroke={MAP29_PALETTE.graphite}
            strokeWidth={1}
            opacity={clamp01(draftP * 0.4 + zoneHolyPlaceP * 0.6)}
          />
        ))}

        {/* Zone 2 Illumination: Holy Place Furniture (Table of Showbread, Golden Menorah, Altar of Incense) */}
        <g opacity={0.2 * draftP + 0.8 * zoneHolyPlaceP}>
          {/* Menorah Warm Lampstand Glow */}
          <circle
            cx={MENORAH_X}
            cy={MENORAH_Y}
            r={32}
            fill={`url(#${menorahGradId})`}
            opacity={zoneHolyPlaceP}
          />
          {/* Table of Showbread (North side) */}
          <rect
            x={SHOWBREAD_X - 15}
            y={SHOWBREAD_Y - 8}
            width={30}
            height={16}
            rx={1.5}
            fill={MAP29_PALETTE.mercyGold}
            stroke={MAP29_PALETTE.graphite}
            strokeWidth={1.3}
          />
          {/* Golden Menorah (South side: 7 lamp points along golden crossbar) */}
          <line
            x1={MENORAH_X - 16}
            y1={MENORAH_Y}
            x2={MENORAH_X + 16}
            y2={MENORAH_Y}
            stroke={MAP29_PALETTE.mercyGold}
            strokeWidth={2.6}
          />
          {[-15, -10, -5, 0, 5, 10, 15].map((dx, k) => (
            <circle
              key={k}
              cx={MENORAH_X + dx}
              cy={MENORAH_Y}
              r={2.1}
              fill={MAP29_PALETTE.vellum}
              stroke={MAP29_PALETTE.graphite}
              strokeWidth={0.8}
            />
          ))}
          {/* Golden Altar of Incense (directly before the Veil) */}
          <rect
            x={INCENSE_X - 7}
            y={INCENSE_Y - 7}
            width={14}
            height={14}
            fill={MAP29_PALETTE.mercyGold}
            stroke={MAP29_PALETTE.graphite}
            strokeWidth={1.3}
          />
        </g>

        {/* Zone 3 Illumination: The Inner Veil Triad (#274175 Blue, #632B5D Purple, #A62B2A Scarlet) */}
        <g opacity={0.25 * draftP + 0.75 * zoneVeilP}>
          <line
            x1={VEIL_X - 2.4}
            y1={TENT_Y0 + 3}
            x2={VEIL_X - 2.4}
            y2={TENT_Y1 - 3}
            stroke={MAP29_PALETTE.veilBlue}
            strokeWidth={2.4}
          />
          <line
            x1={VEIL_X}
            y1={TENT_Y0 + 3}
            x2={VEIL_X}
            y2={TENT_Y1 - 3}
            stroke={MAP29_PALETTE.veilPurple}
            strokeWidth={2.4}
          />
          <line
            x1={VEIL_X + 2.4}
            y1={TENT_Y0 + 3}
            x2={VEIL_X + 2.4}
            y2={TENT_Y1 - 3}
            stroke={MAP29_PALETTE.veilScarlet}
            strokeWidth={2.4}
          />
          {[0, 1, 2, 3].map((vp) => (
            <circle
              key={`vp-${vp}`}
              cx={VEIL_X}
              cy={TENT_Y0 + 8 + vp * ((TENT_H - 16) / 3)}
              r={2.8}
              fill={MAP29_PALETTE.mercyGold}
              stroke={MAP29_PALETTE.graphite}
              strokeWidth={0.9}
            />
          ))}
        </g>

        {/* Zone 4 Illumination: Holy of Holies (10 × 10 Cubits) — Golden Ark, Mercy Seat & Radial Shekinah Glow */}
        <g opacity={0.2 * draftP + 0.8 * zoneShekinahP}>
          <circle
            cx={ARK_X}
            cy={ARK_Y}
            r={66 + 6 * pulse}
            fill={`url(#${shekinahGradId})`}
            opacity={zoneShekinahP}
          />
          {/* Carrying staves */}
          <line
            x1={ARK_X - 18}
            y1={ARK_Y - 13}
            x2={ARK_X + 20}
            y2={ARK_Y - 13}
            stroke={MAP29_PALETTE.mercyGold}
            strokeWidth={2}
          />
          <line
            x1={ARK_X - 18}
            y1={ARK_Y + 13}
            x2={ARK_X + 20}
            y2={ARK_Y + 13}
            stroke={MAP29_PALETTE.mercyGold}
            strokeWidth={2}
          />
          {/* Ark & Mercy Seat */}
          <rect
            x={ARK_X - 11}
            y={ARK_Y - 16}
            width={22}
            height={32}
            rx={2}
            fill={MAP29_PALETTE.mercyGold}
            stroke={MAP29_PALETTE.graphite}
            strokeWidth={1.6}
          />
          {/* Inward-arching Cherubim wing plan emblem */}
          <path
            d={`M ${ARK_X - 4} ${ARK_Y - 10} Q ${ARK_X + 5} ${ARK_Y - 3} ${ARK_X} ${ARK_Y - 1} M ${ARK_X - 4} ${ARK_Y + 10} Q ${ARK_X + 5} ${ARK_Y + 3} ${ARK_X} ${ARK_Y + 1}`}
            fill="none"
            stroke={MAP29_PALETTE.graphite}
            strokeWidth={1.3}
          />
          <circle cx={ARK_X} cy={ARK_Y} r={3.2} fill={MAP29_PALETTE.vellum} />
        </g>

        {/* 7 Non-Overlapping Gambetta True Italic (24px) Architectural Callouts Strictly Inside SafeBox */}
        {callouts.map((c) => {
          if (c.p <= 0.01) return null;
          const ev = evolvePath(c.p, c.leader);
          return (
            <g key={c.label} opacity={c.p}>
              <path
                d={c.leader}
                fill="none"
                stroke={MAP29_PALETTE.graphite}
                strokeWidth={1.25}
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
              <circle
                cx={c.anchor === "end" ? c.tx + 8 : c.anchor === "start" ? c.tx - 8 : c.tx}
                cy={c.anchor === "middle" ? c.ty + 8 : c.ty - 7}
                r={2.8}
                fill={c.accent}
              />
              <text
                x={c.tx}
                y={c.ty}
                textAnchor={c.anchor}
                stroke={MAP29_PALETTE.vellum}
                strokeWidth={5}
                strokeLinejoin="round"
                paintOrder="stroke"
                fill={MAP29_PALETTE.graphite}
                style={{
                  fontFamily: FOUNDRY_FONTS.GAMBETTA,
                  fontStyle: "italic",
                  fontVariationSettings: '"wght" 540',
                  fontSize: 24,
                }}
              >
                {c.label}
              </text>
            </g>
          );
        })}

        {/* Beaux-Arts Architectural Cubit Dimension Witness Bar Inside Bottom SafeBox (y = 606) */}
        <g opacity={clamp01((sec - 0.5) * 1.6)}>
          <line x1={COURT_X0} y1={594} x2={COURT_X0} y2={614} stroke={MAP29_PALETTE.graphite} strokeWidth={1.3} />
          <line x1={COURT_X1} y1={594} x2={COURT_X1} y2={614} stroke={MAP29_PALETTE.graphite} strokeWidth={1.3} />
          <line x1={COURT_X0} y1={604} x2={805} y2={604} stroke={MAP29_PALETTE.graphite} strokeWidth={1.1} />
          <line x1={1095} y1={604} x2={COURT_X1} y2={604} stroke={MAP29_PALETTE.graphite} strokeWidth={1.1} />
          <text
            x={CX}
            y={609}
            textAnchor="middle"
            fill={MAP29_PALETTE.graphite}
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.14em",
            }}
          >
            WEST ← 100 × 50 CUBITS COURT → EAST
          </text>
        </g>
      </svg>

      {/* Upper SafeBox Beaux-Arts Architectural Title Cartouche (y ∈ [76, 224]) */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "flex-start",
          alignItems: "center",
          paddingTop: 4,
        }}
      >
        <div
          style={{
            width: "100%",
            padding: "12px 28px 14px",
            background: "rgba(245, 242, 233, 0.94)",
            border: `1.5px solid rgba(37, 39, 41, 0.42)`,
            boxShadow: "0 8px 24px rgba(37, 39, 41, 0.08)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <KerningSettle delay={0} duration={22} fromEm={0.22} toEm={0.15}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                color: MAP29_PALETTE.acacia,
                textTransform: "uppercase",
                marginBottom: 4,
              }}
            >
              EXODUS 25:8 · MEASURED SANCTUARY PLAN · 100 × 50 CUBITS
            </div>
          </KerningSettle>

          <BaselineGlide delay={6} duration={24}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.CABINET,
                fontVariationSettings: '"wght" 700',
                fontSize: 52,
                lineHeight: 1.05,
                letterSpacing: "-0.02em",
                color: MAP29_PALETTE.graphite,
                marginBottom: 6,
              }}
            >
              “The Architecture of God’s Presence”
            </div>
          </BaselineGlide>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <span
              dir="rtl"
              style={{
                fontFamily: FOUNDRY_FONTS.HEBREW,
                fontSize: 27,
                fontWeight: 700,
                color: MAP29_PALETTE.acacia,
                lineHeight: 1,
              }}
            >
              קֹדֶשׁ הַקֳּדָשִׁים
            </span>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GAMBETTA,
                fontStyle: "italic",
                fontVariationSettings: '"wght" 480',
                fontSize: 23,
                color: MAP29_PALETTE.graphite,
                lineHeight: 1.1,
              }}
            >
              Qōdesh Ha-Qŏdāshîm — Holy of Holies (Hebrews 9:1–12)
            </span>
          </div>
        </div>
      </SafeBox>

      <PaperPrintOverlay opacity={0.07} vignette={0.16} />
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #30 · MAP-30-Genealogy-42Gen-Golden-River
// Matthew 1:1–17 ("The Royal Lineage of Grace")
// Ultra-wide 1900px d3-shape (curveCatmullRom) 12-strand alluvial lineage river
// flowing left-to-right across 42 subtle generational vertical datum ticks (0–2.4s):
//   - Epoch I (Gen 01–14, #C69B56 Patriarchal Ochre): Abraham headwaters -> David
//   - Epoch II (Gen 15–28, #D47941 Davidic Terracotta-Gold): flourishes wide under
//     Solomon/Judah's kings, then visibly constricts into a single fragile
//     #4A5968 / #F0C764 remnant thread through the Babylonian Exile bottleneck (x ≈ 1080)!
//   - Epoch III (Gen 29–42, #F0C764 Messianic Delta Gold): re-expands from Zerubbabel
//     into a luminous 12-strand golden delta across the entire right wing!
// Simultaneously (1.1–2.7s), 5 luminous #FFFDF6 pearl-white tributary arcs
// (Tamar · Rahab · Ruth · Uriah's Wife · Mary) merge into the royal artery with
// >= 24px Satoshi callout pills inside SafeBox.
// ═══════════════════════════════════════════════════════════════════════════════

const MAP30_PALETTE = {
  covenantEarth: "#131715",
  patriarchOchre: "#C69B56",
  davidicTerracotta: "#D47941",
  exileSlate: "#4A5968",
  gracePearl: "#FFFDF6",
  messianicGold: "#F0C764",
  warmCream: "#F4EFE4",
} as const;

interface GraceTributarySpec {
  name: string;
  pillX: number;
  pillY: number;
  pillW: number;
  startX: number;
  startY: number;
  ctrl1X: number;
  ctrl1Y: number;
  ctrl2X: number;
  ctrl2Y: number;
  mergeX: number;
  mergeY: number;
  delaySec: number;
}

/**
 * Evaluates the 42-generation alluvial river centerline Y and half-width W at horizontal x ∈ [0, 1900],
 * creating a vivid constriction to a single 1.8px fragile thread at the Babylonian Exile bottleneck (x = 1080).
 */
function evalGenealogyEnvelope(x: number): { yc: number; halfW: number } {
  const yc =
    422 +
    Math.sin((x / WALL_W) * Math.PI * 2.1) * 14 -
    Math.exp(-Math.pow((x - 810) / 170, 2)) * 10;

  // Headwaters gather (x=40..300) -> widen to David (x=632) -> swell under Solomon (x=785)
  // -> pinch sharply at Babylonian Exile bottleneck (x=1080) -> flare into Messianic delta (x=1860)
  const headwaterGather = 40 * Math.exp(-Math.pow((x - 45) / 145, 2)) + 22;
  const patriarchalRise = 36 * clamp01((x - 160) / 470);
  const solomonicSwell = 44 * Math.exp(-Math.pow((x - 790) / 135, 2));
  const exilePinch = 1 - 0.975 * Math.exp(-Math.pow((x - 1080) / 76, 2));
  const messianicFlare =
    x > 1080 ? 182 * Math.pow(clamp01((x - 1080) / 780), 1.48) : 0;

  const preExileBase =
    x <= 1080
      ? (headwaterGather + patriarchalRise * (1 - clamp01((x - 900) / 180)) + solomonicSwell) *
        exilePinch
      : 2.2 * Math.exp(-Math.pow((x - 1080) / 85, 2));

  const halfW = Math.max(1.7, preExileBase + messianicFlare);
  return { yc, halfW };
}

export const Map30Genealogy42GenGoldenRiver: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–2.4s: 12-strand alluvial river flows left-to-right across all 1900px & 42 generations
  const riverFlowP = easeInOutCubic(clamp01(sec / 2.4));

  // Subtle living shimmer during 7s hold
  const shimmer = 0.5 + 0.5 * Math.sin(TAU * t);

  // Map 42 generational datum ticks piecewise so Gen 14 (David) = 632 and Gen 28 (Exile) = 1080!
  const genTicks = React.useMemo(() => {
    const xs: { gen: number; x: number; isBoundary: boolean }[] = [];
    for (let g = 1; g <= 42; g++) {
      let gx: number;
      if (g <= 14) {
        gx = 58 + ((g - 1) / 13) * (632 - 58); // 58 .. 632
      } else if (g <= 28) {
        gx = 632 + ((g - 14) / 14) * (1080 - 632); // 664 .. 1080
      } else {
        gx = 1080 + ((g - 28) / 14) * (1842 - 1080); // 1134 .. 1842
      }
      xs.push({
        gen: g,
        x: gx,
        isBoundary: g === 1 || g === 14 || g === 28 || g === 42,
      });
    }
    return xs;
  }, []);

  // Precompute 12 d3-shape Catmull-Rom river strands + Babylonian Exile slate canyon walls
  const { strands, canyonTopD, canyonBotD } = React.useMemo(() => {
    const STRAND_COUNT = 12;
    const X_SAMPLES = 54;
    const curveGen = line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(curveCatmullRom.alpha(0.5));

    const builtStrands = Array.from({ length: STRAND_COUNT }, (_, s) => {
      const u = (s / (STRAND_COUNT - 1)) * 2 - 1; // -1 .. +1
      const pts: [number, number][] = [];

      for (let i = 0; i <= X_SAMPLES; i++) {
        const x = 32 + (i / X_SAMPLES) * (WALL_W - 56);
        const { yc, halfW } = evalGenealogyEnvelope(x);
        // Gentle alluvial braiding damped to zero right at the x=1080 Exile needle
        const pinchDamp = 1 - Math.exp(-Math.pow((x - 1080) / 72, 2));
        const braid =
          noise2D(`alluvial-${s}`, x * 0.0042, s * 0.7) *
          Math.min(16, halfW * 0.24) *
          pinchDamp;
        pts.push([x, yc + u * halfW + braid]);
      }

      const isCoreRemnant = s === 5 || s === 6;
      return {
        d: curveGen(pts) ?? "",
        strokeWidth: isCoreRemnant ? 3.1 : 1.55 + (1 - Math.abs(u)) * 1.1,
        baseOpacity: isCoreRemnant ? 0.96 : 0.44 + (1 - Math.abs(u)) * 0.36,
        delayFrac: Math.abs(u) * 0.08 + pr(3000 + s * 13) * 0.04,
        isCoreRemnant,
      };
    });

    // Babylonian Exile Slate Canyon compression walls flanking x ∈ [965, 1195]
    const topWallPts: [number, number][] = [];
    const botWallPts: [number, number][] = [];
    for (let k = 0; k <= 24; k++) {
      const x = 960 + (k / 24) * 240;
      const { yc, halfW } = evalGenealogyEnvelope(x);
      const flare = 12 + Math.pow((x - 1080) / 88, 2) * 34;
      topWallPts.push([x, yc - halfW - flare]);
      botWallPts.push([x, yc + halfW + flare]);
    }

    return {
      strands: builtStrands,
      canyonTopD: curveGen(topWallPts) ?? "",
      canyonBotD: curveGen(botWallPts) ?? "",
    };
  }, []);

  // 5 Luminous #FFFDF6 Pearl-White Tributary Arcs (Tamar · Rahab · Ruth · Uriah's Wife · Mary)
  // Every callout pill sits strictly inside SafeBox (x ∈ [452, 1420], y ∈ [242, 578]) with ZERO collision!
  const graceTributaries: GraceTributarySpec[] = React.useMemo(
    () => [
      {
        name: "Tamar",
        pillX: 514,
        pillY: 266,
        pillW: 112,
        startX: 514,
        startY: 286,
        ctrl1X: 520,
        ctrl1Y: 344,
        ctrl2X: 548,
        ctrl2Y: 382,
        mergeX: 586,
        mergeY: 392,
        delaySec: 1.1,
      },
      {
        name: "Rahab",
        pillX: 548,
        pillY: 556,
        pillW: 114,
        startX: 548,
        startY: 536,
        ctrl1X: 556,
        ctrl1Y: 486,
        ctrl2X: 582,
        ctrl2Y: 452,
        mergeX: 618,
        mergeY: 438,
        delaySec: 1.28,
      },
      {
        name: "Ruth",
        pillX: 706,
        pillY: 262,
        pillW: 98,
        startX: 706,
        startY: 282,
        ctrl1X: 696,
        ctrl1Y: 338,
        ctrl2X: 662,
        ctrl2Y: 374,
        mergeX: 636,
        mergeY: 398,
        delaySec: 1.46,
      },
      {
        name: "Uriah’s Wife",
        pillX: 796,
        pillY: 558,
        pillW: 178,
        startX: 780,
        startY: 538,
        ctrl1X: 760,
        ctrl1Y: 492,
        ctrl2X: 726,
        ctrl2Y: 458,
        mergeX: 688,
        mergeY: 436,
        delaySec: 1.66,
      },
      {
        name: "Mary",
        pillX: 1324,
        pillY: 268,
        pillW: 102,
        startX: 1324,
        startY: 288,
        ctrl1X: 1336,
        ctrl1Y: 348,
        ctrl2X: 1378,
        ctrl2Y: 384,
        mergeX: 1432,
        mergeY: 398,
        delaySec: 1.92,
      },
    ],
    []
  );

  const riverGradId = `${uid}-genealogy-river-grad`;
  const remnantGradId = `${uid}-genealogy-remnant-grad`;
  const deltaGlowId = `${uid}-messianic-delta-glow`;
  const exileGlowId = `${uid}-exile-canyon-glow`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: MAP30_PALETTE.covenantEarth,
        overflow: "hidden",
      }}
    >
      {/* Subtle Atmospheric Covenant Earth & Right-Wing Messianic Gold Horizon */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 52% 64% at 88% 58%, rgba(240, 199, 100, 0.16) 0%, rgba(19, 23, 21, 0) 70%), radial-gradient(ellipse 44% 52% at 14% 58%, rgba(198, 155, 86, 0.12) 0%, rgba(19, 23, 21, 0) 68%)",
        }}
      />

      {/* Full-Wall SVG: 42 Generational Ticks, 12-Strand Alluvial River, Exile Bottleneck & 5 Pearl Tributaries */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <linearGradient id={riverGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor={MAP30_PALETTE.patriarchOchre} />
            <stop offset="32%" stopColor={MAP30_PALETTE.patriarchOchre} />
            <stop offset="37%" stopColor={MAP30_PALETTE.davidicTerracotta} />
            <stop offset="50%" stopColor={MAP30_PALETTE.davidicTerracotta} />
            <stop offset="55.5%" stopColor={MAP30_PALETTE.exileSlate} />
            <stop offset="58.5%" stopColor={MAP30_PALETTE.exileSlate} />
            <stop offset="63%" stopColor={MAP30_PALETTE.messianicGold} />
            <stop offset="100%" stopColor={MAP30_PALETTE.messianicGold} />
          </linearGradient>

          {/* Core remnant thread stays luminous gold right through the #4A5968 Exile needle */}
          <linearGradient id={remnantGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor={MAP30_PALETTE.patriarchOchre} />
            <stop offset="35%" stopColor={MAP30_PALETTE.davidicTerracotta} />
            <stop offset="54%" stopColor={MAP30_PALETTE.exileSlate} />
            <stop offset="56.8%" stopColor={MAP30_PALETTE.messianicGold} />
            <stop offset="61%" stopColor={MAP30_PALETTE.messianicGold} />
            <stop offset="100%" stopColor={MAP30_PALETTE.gracePearl} />
          </linearGradient>

          <radialGradient id={deltaGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MAP30_PALETTE.messianicGold} stopOpacity={0.32} />
            <stop offset="100%" stopColor={MAP30_PALETTE.messianicGold} stopOpacity={0} />
          </radialGradient>

          <radialGradient id={exileGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MAP30_PALETTE.exileSlate} stopOpacity={0.42} />
            <stop offset="100%" stopColor={MAP30_PALETTE.exileSlate} stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* 42 Subtle Generational Vertical Datum Ticks across 1900px */}
        <g>
          {genTicks.map((tk) => {
            const tickReveal = clamp01((riverFlowP * 1.15 - tk.x / WALL_W) * 4);
            return (
              <g key={tk.gen} opacity={0.14 + 0.42 * tickReveal}>
                <line
                  x1={tk.x}
                  y1={tk.isBoundary ? 236 : 254}
                  x2={tk.x}
                  y2={tk.isBoundary ? 592 : 582}
                  stroke={
                    tk.gen === 28
                      ? MAP30_PALETTE.exileSlate
                      : tk.gen > 28
                        ? MAP30_PALETTE.messianicGold
                        : tk.gen > 14
                          ? MAP30_PALETTE.davidicTerracotta
                          : MAP30_PALETTE.patriarchOchre
                  }
                  strokeWidth={tk.isBoundary ? 1.5 : 0.75}
                  strokeDasharray={tk.isBoundary ? "4 4" : undefined}
                  opacity={tk.isBoundary ? 0.56 : 0.22}
                />
                <circle
                  cx={tk.x}
                  cy={584}
                  r={tk.isBoundary ? 3 : 1.4}
                  fill={
                    tk.gen === 28
                      ? MAP30_PALETTE.exileSlate
                      : MAP30_PALETTE.patriarchOchre
                  }
                  opacity={tk.isBoundary ? 0.8 : 0.4}
                />
              </g>
            );
          })}
        </g>

        {/* Babylonian Exile Slate Canyon Walls & Compression Aura around x = 1080 */}
        <g opacity={clamp01((riverFlowP - 0.45) * 2.2)}>
          <ellipse
            cx={1080}
            cy={421}
            rx={125}
            ry={115}
            fill={`url(#${exileGlowId})`}
          />
          <path
            d={canyonTopD}
            fill="none"
            stroke={MAP30_PALETTE.exileSlate}
            strokeWidth={2.2}
            strokeDasharray="5 4"
            opacity={0.78}
          />
          <path
            d={canyonBotD}
            fill="none"
            stroke={MAP30_PALETTE.exileSlate}
            strokeWidth={2.2}
            strokeDasharray="5 4"
            opacity={0.78}
          />
        </g>

        {/* Right-Wing Messianic Golden Delta Radiance */}
        <ellipse
          cx={1650}
          cy={420}
          rx={280}
          ry={210}
          fill={`url(#${deltaGlowId})`}
          opacity={clamp01((riverFlowP - 0.65) * 2.8) * (0.85 + 0.15 * shimmer)}
        />

        {/* 12-Strand d3-shape Catmull-Rom Alluvial Lineage River (0–2.4s) */}
        {strands.map((st, idx) => {
          const p = clamp01((riverFlowP - st.delayFrac) / (1 - st.delayFrac));
          if (p <= 0.004) return null;
          const ev = evolvePath(p, st.d);
          return (
            <path
              key={`strand-${idx}`}
              d={st.d}
              fill="none"
              stroke={
                st.isCoreRemnant
                  ? `url(#${remnantGradId})`
                  : `url(#${riverGradId})`
              }
              strokeWidth={st.strokeWidth}
              strokeLinecap="round"
              opacity={st.baseOpacity}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}

        {/* Key Genealogical Nodes on the River Inside SafeBox: King David (x=632), Exile Remnant (x=1080), Zerubbabel (x=1195) */}
        {[
          {
            label: "King David",
            sub: "GEN 14",
            x: 632,
            y: 424,
            labelY: 344,
            color: MAP30_PALETTE.davidicTerracotta,
            appearAt: 0.34,
          },
          {
            label: "Exile Bottleneck",
            sub: "GEN 28 · JECONIAH",
            x: 1080,
            y: 421,
            labelY: 282,
            color: MAP30_PALETTE.exileSlate,
            appearAt: 0.58,
          },
          {
            label: "Zerubbabel",
            sub: "GEN 30 · RESTORATION",
            x: 1196,
            y: 421,
            labelY: 544,
            color: MAP30_PALETTE.messianicGold,
            appearAt: 0.66,
          },
        ].map((nd) => {
          const np = easeOutCubic(clamp01((riverFlowP - nd.appearAt) * 3.5));
          if (np <= 0.01) return null;
          const isExile = nd.x === 1080;
          return (
            <g key={nd.label} opacity={np}>
              <line
                x1={nd.x}
                y1={nd.y}
                x2={nd.x}
                y2={nd.labelY + (nd.labelY < nd.y ? 14 : -24)}
                stroke={isExile ? MAP30_PALETTE.messianicGold : nd.color}
                strokeWidth={1.3}
                strokeDasharray="3 3"
                opacity={0.75}
              />
              <circle
                cx={nd.x}
                cy={nd.y}
                r={isExile ? 7.5 : 6}
                fill={isExile ? MAP30_PALETTE.messianicGold : nd.color}
                stroke={MAP30_PALETTE.covenantEarth}
                strokeWidth={2}
              />
              <text
                x={nd.x}
                y={nd.labelY}
                textAnchor="middle"
                fill={MAP30_PALETTE.warmCream}
                style={{
                  fontFamily: FOUNDRY_FONTS.SATOSHI,
                  fontVariationSettings: '"wght" 640',
                  fontSize: 24,
                }}
              >
                {nd.label}
              </text>
              <text
                x={nd.x}
                y={nd.labelY + 18}
                textAnchor="middle"
                fill={isExile ? MAP30_PALETTE.messianicGold : nd.color}
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                }}
              >
                {nd.sub}
              </text>
            </g>
          );
        })}

        {/* 5 Luminous #FFFDF6 Pearl-White Tributary Arcs & >= 24px Satoshi Callout Pills Inside SafeBox (1.1–2.7s) */}
        {graceTributaries.map((tr) => {
          const arcP = easeOutCubic(clamp01((sec - tr.delaySec) / 0.72));
          if (arcP <= 0.005) return null;
          const arcD = `M ${tr.startX} ${tr.startY} C ${tr.ctrl1X} ${tr.ctrl1Y}, ${tr.ctrl2X} ${tr.ctrl2Y}, ${tr.mergeX} ${tr.mergeY}`;
          const ev = evolvePath(arcP, arcD);

          return (
            <g key={tr.name}>
              {/* Soft pearl outer halo + crisp pearl tributary filament */}
              <path
                d={arcD}
                fill="none"
                stroke={MAP30_PALETTE.gracePearl}
                strokeWidth={6}
                strokeLinecap="round"
                opacity={0.18 * arcP}
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
              <path
                d={arcD}
                fill="none"
                stroke={MAP30_PALETTE.gracePearl}
                strokeWidth={2.5}
                strokeLinecap="round"
                opacity={0.95}
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
              {/* Confluence pearl spark where tributary joins the royal artery */}
              <circle
                cx={tr.mergeX}
                cy={tr.mergeY}
                r={4.2}
                fill={MAP30_PALETTE.gracePearl}
                opacity={clamp01((arcP - 0.75) * 4)}
              />

              {/* Satoshi 24px Callout Pill Strictly Inside SafeBox */}
              <g
                transform={`translate(${tr.pillX} ${tr.pillY})`}
                opacity={clamp01(arcP * 1.5)}
              >
                <rect
                  x={-tr.pillW / 2}
                  y={-20}
                  width={tr.pillW}
                  height={38}
                  rx={19}
                  fill="rgba(19, 23, 21, 0.9)"
                  stroke={MAP30_PALETTE.gracePearl}
                  strokeWidth={1.4}
                  strokeOpacity={0.78}
                />
                <text
                  x={0}
                  y={7}
                  textAnchor="middle"
                  fill={MAP30_PALETTE.gracePearl}
                  style={{
                    fontFamily: FOUNDRY_FONTS.SATOSHI,
                    fontVariationSettings: '"wght" 600',
                    fontSize: 24,
                  }}
                >
                  {tr.name}
                </text>
              </g>
            </g>
          );
        })}
      </svg>

      {/* SafeBox Editorial Frame: Upper Title Triad (Hebrew Abraham -> Boska -> Greek Christos) & Bottom 14+14+14 Bar */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "stretch",
          padding: "4px 0",
        }}
      >
        {/* Upper SafeBox Title Header */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "10px 16px 14px",
            borderRadius: 12,
            background: "rgba(19, 23, 21, 0.82)",
            border: "1px solid rgba(198, 155, 86, 0.34)",
          }}
        >
          <KerningSettle delay={0} duration={22} fromEm={0.22} toEm={0.16}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                color: MAP30_PALETTE.patriarchOchre,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              MATTHEW 1:1–17 · 14 + 14 + 14 GENERATIONS
            </div>
          </KerningSettle>

          {/* Horizontal Triad Inside SafeBox: RTL Hebrew אַבְרָהָם -> Boska 54px Headline -> Polytonic Greek Χριστός */}
          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            {/* Headwaters: RTL Hebrew Abraham */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                minWidth: 112,
              }}
            >
              <span
                dir="rtl"
                style={{
                  fontFamily: FOUNDRY_FONTS.HEBREW,
                  fontSize: 32,
                  fontWeight: 700,
                  color: MAP30_PALETTE.patriarchOchre,
                  lineHeight: 1.05,
                }}
              >
                אַבְרָהָם
              </span>
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: MAP30_PALETTE.patriarchOchre,
                  marginTop: 3,
                }}
              >
                ABRAHAM · 01
              </span>
            </div>

            {/* Centerpiece Boska 54px Headline */}
            <BaselineGlide delay={6} duration={24}>
              <div
                style={{
                  fontFamily: FOUNDRY_FONTS.BOSKA,
                  fontVariationSettings: '"wght" 650',
                  fontSize: 54,
                  lineHeight: 1.04,
                  letterSpacing: "-0.015em",
                  color: MAP30_PALETTE.warmCream,
                  textAlign: "center",
                  whiteSpace: "nowrap",
                }}
              >
                The Royal Lineage of{" "}
                <GoldFoilText
                  style={{
                    fontFamily: FOUNDRY_FONTS.BOSKA,
                    fontStyle: "italic",
                    fontVariationSettings: '"wght" 650',
                  }}
                >
                  Grace
                </GoldFoilText>
              </div>
            </BaselineGlide>

            {/* Messianic Delta: Polytonic Greek Christos */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                minWidth: 112,
              }}
            >
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GREEK,
                  fontSize: 32,
                  fontWeight: 700,
                  color: MAP30_PALETTE.messianicGold,
                  lineHeight: 1.05,
                }}
              >
                Χριστός
              </span>
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: MAP30_PALETTE.messianicGold,
                  marginTop: 3,
                }}
              >
                CHRISTOS · 42
              </span>
            </div>
          </div>
        </div>

        {/* Bottom SafeBox Three-Epoch 14-Generation Datum Legend (y ∈ [596, 626]) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "6px 18px",
            borderTop: "1px solid rgba(198, 155, 86, 0.3)",
            background: "rgba(19, 23, 21, 0.78)",
            borderRadius: 6,
            opacity: clamp01((sec - 0.4) * 1.8),
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.11em",
              color: MAP30_PALETTE.patriarchOchre,
            }}
          >
            I · 14 GEN · PATRIARCHS
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.11em",
              color: MAP30_PALETTE.davidicTerracotta,
            }}
          >
            II · 14 GEN · ROYALTY TO EXILE
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.11em",
              color: MAP30_PALETTE.messianicGold,
            }}
          >
            III · 14 GEN · EXILE TO MESSIAH
          </span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 06A (Designs #28–#30) Anthology Registry Specs ───────────

export const CARTOGRAPHY_A_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "MAP-28-Sinai-Topographic-Exodus",
    world: "W06",
    number: 28,
    title: "Sinai Hypsometric Elevation Contour Map + Synchronized Profile Sparkline",
    component: Map28SinaiTopographicExodus,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "MAP-29-Tabernacle-Cubit-Cutaway-CAD",
    world: "W06",
    number: 29,
    title: "Measured Beaux-Arts Tabernacle & Holy of Holies Architectural Plan",
    component: Map29TabernacleCubitCutawayCAD,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "MAP-30-Genealogy-42Gen-Golden-River",
    world: "W06",
    number: 30,
    title: "Matthew 1 Forty-Two Generation Alluvial Lineage River",
    component: Map30Genealogy42GenGoldenRiver,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
