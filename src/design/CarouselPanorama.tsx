import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { z } from "zod";
import { QrCodeSvg } from "../core/QrCodeSvg";
import { BrandArchetypeSchema, resolveBrandTokens } from "./BrandProfiles";
import { ensureApcaContrast } from "./ColorScience";
import { GraphicImageShader } from "./GraphicShaders";
import { RotarySeal } from "./GridSystem";

export const CarouselCardSchema = z.object({
  kicker: z.string(),
  headline: z.string(),
  body: z.string(),
  highlightStat: z.string().optional(),
});

export const CarouselPanoramaSchema = z.object({
  brand: BrandArchetypeSchema.default("swiss-atelier"),
  mode: z.enum(["light", "dark"]).optional(),
  seriesTitle: z.string().default("DESIGN ARCHITECTURE"),
  heroImageSrc: z.string().default("plates/scholar-desk.jpg"),
  surfaceEffect: z
    .enum(["risograph", "halftone", "bayer-dither", "duotone", "fluted-glass"])
    .default("duotone"),
  cards: z
    .array(CarouselCardSchema)
    .min(2)
    .max(8)
    .default([
      {
        kicker: "01 · THE PROBLEM",
        headline: "Why Centered Templates Feel Generic",
        body: "When every graphic puts text dead-center, visual tension disappears and every brand looks identical.",
      },
      {
        kicker: "02 · MODULAR GRIDS",
        headline: "Asymmetry Creates Editorial Authority",
        body: "A 12-column Swiss grid locks headlines, photography, and data tables into deliberate mathematical proportion.",
        highlightStat: "12×8",
      },
      {
        kicker: "03 · COLOR SCIENCE",
        headline: "OKLCH & APCA Guarantee Legibility",
        body: "Perceptually uniform tonal scales keep hue shifts balanced while auto-healing contrast above Lc 75.",
        highlightStat: "Lc 85",
      },
      {
        kicker: "04 · ONE BRIEF, ALL SURFACES",
        headline: "Print, Carousels, 3D Mockups & Cinema",
        body: "Compile 300-DPI bleed PDFs, seamless swipe panoramas, editable SVGs, and LED walls from one source.",
      },
    ]),
  ctaLabel: z.string().default("SCAN TO EXPLORE THE FULL MONOGRAPH →"),
  qrUrl: z.string().optional(),
});

export type CarouselPanoramaProps = z.infer<typeof CarouselPanoramaSchema>;

/**
 * Seamless Multi-Card Panoramic Social Carousel (<CarouselPanorama>).
 * Renders an N × 1080 × 1350 (4:5 portrait) continuous wide canvas where geometric architectural
 * ribbons, cross-seam graphic shader plates, and hairline tracks flow right across card boundaries
 * so swiping on Instagram or LinkedIn feels like one continuous art print!
 */
export const CarouselPanorama: React.FC<CarouselPanoramaProps> = (rawProps) => {
  const props = CarouselPanoramaSchema.parse(rawProps);
  const { width, height } = useVideoConfig();
  const count = props.cards.length;
  const panelW = width / count;

  const { spec, palette, fonts } = resolveBrandTokens(props.brand);
  const activeMode = props.mode ?? spec.defaultMode;
  const tok = activeMode === "dark" ? palette.dark : palette.light;
  const ink = ensureApcaContrast(tok.ink, tok.paper, 82).hex;

  // Build a continuous cubic S-curve ribbon spanning from x=0 to x=width across ALL swipe seams
  const ribbonPoints = Array.from({ length: count * 12 + 1 }, (_, i) => {
    const u = i / (count * 12);
    const x = u * width;
    const y =
      height * 0.62 +
      Math.sin(u * Math.PI * count * 0.85) * (height * 0.16) +
      Math.cos(u * Math.PI * 2.0) * (height * 0.06);
    return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");

  return (
    <AbsoluteFill style={{ background: tok.paper, overflow: "hidden" }}>
      {/* Continuous Cross-Seam Architectural Wave & Hairline Grid Spanning All N Panels */}
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Top & Bottom Continuous Horizon Rules */}
        <line x1={0} y1={108} x2={width} y2={108} stroke={tok.border} strokeWidth={1.5} />
        <line x1={0} y1={height - 110} x2={width} y2={height - 110} stroke={tok.border} strokeWidth={1.5} />

        {/* Bold Cross-Seam Brand Ribbon */}
        <path
          d={ribbonPoints}
          fill="none"
          stroke={tok.accent}
          strokeWidth={64}
          strokeLinecap="round"
          opacity={0.14}
        />
        <path
          d={ribbonPoints}
          fill="none"
          stroke={tok.accent}
          strokeWidth={2.5}
          opacity={0.72}
        />

        {/* Large Ghosted Cross-Boundary Geometric Circles Straddling Swipe Seams */}
        {Array.from({ length: count - 1 }).map((_, seamIdx) => {
          const seamX = (seamIdx + 1) * panelW;
          const cy = seamIdx % 2 === 0 ? height * 0.34 : height * 0.72;
          return (
            <g key={seamIdx}>
              <circle
                cx={seamX}
                cy={cy}
                r={210}
                fill="none"
                stroke={tok.accent}
                strokeWidth={1.8}
                opacity={0.35}
              />
              <circle cx={seamX} cy={cy} r={8} fill={tok.accent} opacity={0.75} />
            </g>
          );
        })}
      </svg>

      {/* Cross-Seam Graphic Shader Plate Straddling Panel 1 -> Panel 2 Seam! */}
      <div
        data-design-role="subject"
        style={{
          position: "absolute",
          left: Math.round(panelW * 0.58),
          top: Math.round(height * 0.54),
          width: Math.round(panelW * 0.84),
          height: Math.round(height * 0.29),
          border: `2px solid ${ink}`,
          overflow: "hidden",
        }}
      >
        <GraphicImageShader
          src={props.heroImageSrc}
          effect={props.surfaceEffect}
          paperColor={tok.paper}
          inkA={ink}
          inkB={tok.accent}
          width={Math.round(panelW * 0.84)}
          height={Math.round(height * 0.29)}
          frequency={64}
        />
      </div>

      {/* Individual Panel Safe Content Zones */}
      {props.cards.map((card, idx) => {
        const left = idx * panelW;
        const isFirst = idx === 0;
        const isLast = idx === count - 1;
        const placeTop = idx === 0 || idx === 1;

        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left,
              top: 0,
              width: panelW,
              height,
              padding: "44px 76px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            {/* Running Folio Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  font: `700 15px/1 ${fonts.mono}`,
                  letterSpacing: "0.2em",
                  color: ink,
                }}
              >
                {spec.name.toUpperCase()} · {props.seriesTitle}
              </span>
              <span
                style={{
                  font: `700 15px/1 ${fonts.mono}`,
                  letterSpacing: "0.16em",
                  color: tok.accent,
                }}
              >
                {String(idx + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </span>
            </div>

            {/* Main Editorial Copy Block (positioned clear of the cross-seam artwork on panels 1–2) */}
            <div
              data-design-role="text"
              style={{
                marginTop: placeTop ? 46 : 120,
                marginBottom: placeTop ? "auto" : 110,
                maxWidth: panelW - 152,
              }}
            >
              <div
                style={{
                  font: `700 16px/1 ${fonts.mono}`,
                  letterSpacing: "0.22em",
                  color: tok.accent,
                  textTransform: "uppercase",
                  marginBottom: 20,
                }}
              >
                {card.kicker}
              </div>

              {card.highlightStat && (
                <div
                  style={{
                    font: `800 96px/0.95 ${fonts.display}`,
                    color: tok.accent,
                    letterSpacing: "-0.03em",
                    fontVariantNumeric: "lining-nums",
                    marginBottom: 18,
                  }}
                >
                  {card.highlightStat}
                </div>
              )}

              <div
                style={{
                  font: `800 ${isFirst ? 68 : 56}px/1.08 ${fonts.display}`,
                  color: ink,
                  letterSpacing: "-0.025em",
                  textWrap: "balance",
                }}
              >
                {card.headline}
              </div>

              <div
                style={{
                  font: `450 26px/1.44 ${fonts.body}`,
                  color: tok.inkMuted,
                  marginTop: 24,
                  maxWidth: panelW - 190,
                }}
              >
                {card.body}
              </div>

              {isLast && (
                <div
                  style={{
                    marginTop: 42,
                    display: "flex",
                    alignItems: "center",
                    gap: 24,
                    padding: "20px 24px",
                    background: tok.surface,
                    border: `1.5px solid ${ink}`,
                  }}
                >
                  <div style={{ width: 96, height: 96, flexShrink: 0 }}>
                    <QrCodeSvg value={props.qrUrl ?? spec.qrUrl} size={96} fgColor={ink} bgColor={tok.surface} />
                  </div>
                  <div>
                    <div
                      style={{
                        font: `700 14px/1.2 ${fonts.mono}`,
                        letterSpacing: "0.18em",
                        color: tok.accent,
                      }}
                    >
                      {props.ctaLabel}
                    </div>
                    <div
                      style={{
                        font: `600 18px/1.4 ${fonts.body}`,
                        color: ink,
                        marginTop: 6,
                      }}
                    >
                      {spec.domain}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Swipe Prompt / Rotary Stamp */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  font: `600 14px/1 ${fonts.mono}`,
                  letterSpacing: "0.16em",
                  color: tok.inkMuted,
                }}
              >
                {spec.domain.toUpperCase()}
              </span>
              {isFirst ? (
                <RotarySeal
                  text={`${spec.name.toUpperCase()} · SWIPE PANORAMA · `}
                  centerLabel="01→"
                  color={tok.accent}
                  fontFamily={fonts.mono}
                  size={84}
                  spin={false}
                />
              ) : (
                <span
                  style={{
                    font: `700 14px/1 ${fonts.mono}`,
                    letterSpacing: "0.2em",
                    color: tok.accent,
                  }}
                >
                  {isLast ? "END OF SERIES ●" : "SWIPE CONTINUOUS →"}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
