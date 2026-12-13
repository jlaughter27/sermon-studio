import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import worldAtlas from "world-atlas/countries-110m.json";
import { DrawPath, PaperPrintOverlay } from "../../../core/Materials";
import { SafeBox } from "../../../core/SafeBox";
import { TAU, WALL_H, WALL_W, clamp01, easeOutCubic, easeOutExpo, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

export interface GeoStop {
  label: string;
  sublabel?: string;
  lon: number;
  lat: number;
  labelDy?: number;
}

const DEFAULT_STOPS: GeoStop[] = [
  { label: "Jerusalem", sublabel: "Acts 23", lon: 35.21, lat: 31.77, labelDy: 24 },
  { label: "Antioch", sublabel: "Syria", lon: 36.16, lat: 36.20, labelDy: -34 },
  { label: "Ephesus", sublabel: "Asia Minor", lon: 27.34, lat: 37.94, labelDy: -34 },
  { label: "Corinth", sublabel: "Achaia", lon: 22.93, lat: 37.91, labelDy: 26 },
  { label: "Rome", sublabel: "Acts 28", lon: 12.50, lat: 41.90, labelDy: 26 },
];

/**
 * Genuine Cartographic Historical Biblical Map powered by `d3-geo` + `topojson-client`
 * + `world-atlas` real Mediterranean coastlines + `@remotion/paths` animated voyage arc!
 */
export const BiblicalMapMotif: React.FC<{
  kicker?: string;
  headline?: string;
  stops?: GeoStop[];
  showGuides?: boolean;
}> = ({
  kicker = "ACTS 27–28 · THE GOSPEL TO THE ENDS OF THE EARTH",
  headline = "From Jerusalem to Rome",
  stops = DEFAULT_STOPS,
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();

  // Compute real Eastern Mediterranean projection strictly fitting inside safe/wing horizon
  const { landPaths, projectedStops, routePath } = React.useMemo(() => {
    const proj = geoMercator()
      .center([24.5, 36.8])
      .scale(1520)
      .translate([WALL_W / 2, WALL_H * 0.62]);

    const pathGen = geoPath(proj);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const countries = feature(worldAtlas as any, (worldAtlas as any).objects.countries) as any;
    const landPathsList: string[] = (countries.features ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f: any) => pathGen(f) ?? "")
      .filter(Boolean);

    const pts = stops.map((s) => {
      const [x, y] = proj([s.lon, s.lat]) ?? [WALL_W / 2, WALL_H / 2];
      return { ...s, x, y };
    });

    // Build smooth maritime Bezier curve linking each historical city (safe for 0 or 1 stop)
    let d = "";
    if (pts.length >= 2) {
      d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2 + (i % 2 === 0 ? -36 : 38);
        d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      }
    }

    return { landPaths: landPathsList, projectedStops: pts, routePath: d };
  }, [stops]);

  const routeP = easeOutExpo((frame - 18) / 76);

  return (
    <AbsoluteFill style={{ background: "#ede3ce", overflow: "hidden" }}>
      {/* Warm antique parchment base */}
      <Img
        src={staticFile("media/advent-cream.jpg")}
        style={{
          position: "absolute",
          left: -30 + Math.sin(TAU * t) * 6,
          top: -340 + Math.cos(TAU * t) * 4,
          width: WALL_W + 60,
          height: 1440,
          objectFit: "cover",
          filter: "brightness(0.95) sepia(0.28) saturate(1.15)",
        }}
      />

      {/* Cartographic SVG Layer: Real Mediterranean Coastlines + Meridians + Animated Route */}
      <svg width={WALL_W} height={WALL_H} style={{ position: "absolute", inset: 0 }}>
        {/* Nautical latitude / longitude graticule lines */}
        {[140, 260, 380, 500, 620].map((y) => (
          <line key={`lat-${y}`} x1={0} y1={y} x2={WALL_W} y2={y} stroke="rgba(122,86,44,0.13)" strokeWidth={1} />
        ))}
        {[220, 440, 660, 880, 1100, 1320, 1540, 1760].map((x) => (
          <line key={`lon-${x}`} x1={x} y1={0} x2={x} y2={WALL_H} stroke="rgba(122,86,44,0.13)" strokeWidth={1} />
        ))}

        {/* Real D3-Geo Mediterranean Landmasses */}
        <g>
          {landPaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="rgba(186, 156, 110, 0.38)"
              stroke="rgba(110, 74, 34, 0.56)"
              strokeWidth={1.35}
            />
          ))}
        </g>

        {/* Sea label watermark */}
        <text
          x={950}
          y={536}
          textAnchor="middle"
          fill="rgba(112, 76, 38, 0.28)"
          style={{
            font: `500 22px/1 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
            letterSpacing: 16,
          }}
        >
          MEDITERRANEAN SEA
        </text>

        {/* Animated historical route drawing across the Mediterranean */}
        <DrawPath
          d={routePath}
          progress={routeP}
          stroke="#b83a14"
          strokeWidth={3.4}
          spark
          sparkColor="#ffcf75"
        />

        {/* Pulsing historical city pins & crisp serif labels */}
        {projectedStops.map((pt, idx) => {
          const threshold = idx / Math.max(1, projectedStops.length - 0.55);
          const stopP = easeOutCubic(clamp01((routeP - threshold) * 3.4));
          const pulse = 1 + 0.24 * Math.sin(TAU * t * 2 + idx);
          const isTerminal = idx === 0 || idx === projectedStops.length - 1;
          return (
            <g key={pt.label} transform={`translate(${pt.x} ${pt.y})`} opacity={stopP}>
              <circle r={(isTerminal ? 15 : 11) * pulse} fill="#b83a14" opacity={0.2} />
              <circle r={isTerminal ? 6.5 : 5} fill="#b83a14" stroke="#fbf6ea" strokeWidth={2} />
              <text
                x={0}
                y={pt.labelDy ?? 24}
                textAnchor="middle"
                fill="#2a1d11"
                style={{ font: `600 ${isTerminal ? 23 : 19}px/1 ${FOUNDRY_FONTS.ZODIAK}` }}
              >
                {pt.label}
              </text>
              {pt.sublabel && (
                <text
                  x={0}
                  y={(pt.labelDy ?? 24) + 18}
                  textAnchor="middle"
                  fill="#784b22"
                  style={{ font: `500 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: 2 }}
                >
                  {pt.sublabel.toUpperCase()}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Top Editorial Header strictly inside SafeBox */}
      <SafeBox showGuides={showGuides} style={{ justifyContent: "flex-start", paddingTop: 12 }}>
        <div
          style={{
            padding: "14px 32px 16px",
            borderRadius: 12,
            background: "rgba(246, 238, 222, 0.86)",
            border: "1px solid rgba(155, 118, 68, 0.38)",
            boxShadow: "0 12px 30px rgba(72, 46, 16, 0.14)",
          }}
        >
          <KerningSettle delay={4} duration={24} fromEm={0.22} toEm={0.14}>
            <div
              style={{
                font: `500 15px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                color: "#9a441a",
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              {kicker}
            </div>
          </KerningSettle>
          <BaselineGlide delay={10} duration={24}>
            <div style={{ font: `600 44px/1.05 ${FOUNDRY_FONTS.ZODIAK}`, color: "#261a10" }}>
              {headline}
            </div>
          </BaselineGlide>
        </div>
      </SafeBox>

      <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.08} vignette={0.18} />
    </AbsoluteFill>
  );
};
