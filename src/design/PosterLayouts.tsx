import React from "react";
import { useVideoConfig } from "remotion";
import { z } from "zod";
import { AutoFitHeadline } from "../core/AutoFitText";
import { QrCodeSvg } from "../core/QrCodeSvg";
import { BrandArchetypeSchema, resolveBrandTokens } from "./BrandProfiles";
import { ensureApcaContrast } from "./ColorScience";
import { GraphicImageShader, MeshGradientStage } from "./GraphicShaders";
import {
  BentoCard,
  EditorialSpecTable,
  GridCell,
  RotarySeal,
  SwissGrid,
} from "./GridSystem";

export const PosterArchetypeSchema = z.enum([
  "swiss-exhibition",
  "bento-launch",
  "risograph-zine",
  "editorial-thumbnail",
]);
export type PosterArchetypeId = z.infer<typeof PosterArchetypeSchema>;

export const PosterSpecSchema = z.object({
  archetype: PosterArchetypeSchema.default("swiss-exhibition"),
  brand: BrandArchetypeSchema.default("swiss-atelier"),
  mode: z.enum(["light", "dark"]).optional(),
  kicker: z.string().default("EXHIBITION MONOGRAPH · ZÜRICH"),
  headline: z.string().default("Grid & Form"),
  subheadline: z.string().default("Constructive typography, mathematical proportion, and tactile ink architecture across print and screen."),
  issueBadge: z.string().default("№14"),
  imageSrc: z.string().default("plates/bethlehem-lantern.jpg"),
  surfaceEffect: z
    .enum(["risograph", "halftone", "bayer-dither", "duotone", "fluted-glass"])
    .default("halftone"),
  specs: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .default([
      { label: "DATE", value: "OCT 14 — NOV 28, 2027" },
      { label: "VENUE", value: "KUNSTHALLE · HALL 03" },
      { label: "CURATION", value: "MÜLLER & CO. ATELIER" },
      { label: "ADMISSION", value: "OPEN REGISTRATION" },
    ]),
  bentoItems: z
    .array(
      z.object({
        kicker: z.string(),
        metric: z.string().optional(),
        title: z.string(),
        body: z.string().optional(),
      })
    )
    .default([
      {
        kicker: "THROUGHPUT",
        metric: "10.4×",
        title: "Zero-Blur GPU Pipeline",
        body: "Perceptually uniform OKLCH color science & hardware shaders.",
      },
      {
        kicker: "CONTRAST",
        metric: "Lc 85+",
        title: "APCA Auto-Healed Type",
        body: "Guaranteed human legibility across posters, decks, and carousels.",
      },
      {
        kicker: "DELIVERABLES",
        metric: "300 DPI",
        title: "Prepress PDF + Vector SVG",
        body: "0.125in bleed, trim marks, panoramic carousels, and 3D mockups.",
      },
    ]),
  qrUrl: z.string().optional(),
  /** Prepress bleed padding in pixels (0 for digital screens, 38 for 0.125in @ 300 DPI) */
  bleedPx: z.number().int().min(0).default(0),
  showCropMarks: z.boolean().default(false),
  showGridHairlines: z.boolean().default(false),
});

export type PosterSpec = z.infer<typeof PosterSpecSchema>;

export const UniversalPoster: React.FC<PosterSpec> = (rawProps) => {
  const props = PosterSpecSchema.parse(rawProps);
  const { width, height } = useVideoConfig();
  const { spec, palette, fonts } = resolveBrandTokens(props.brand);
  const activeMode = props.mode ?? spec.defaultMode;
  const tok = activeMode === "dark" ? palette.dark : palette.light;
  const qrPayload = props.qrUrl ?? spec.qrUrl;
  const isPortrait = height >= width;
  const minDim = Math.min(width, height);
  const scale = minDim / 1000;

  // ── Archetype 1: Josef Müller-Brockmann Swiss Modular Poster (Portrait OR Landscape) ──
  if (props.archetype === "swiss-exhibition") {
    const heroInk = ensureApcaContrast(tok.ink, tok.paper, 82).hex;
    return (
      <SwissGrid
        cols={12}
        rows={isPortrait ? 12 : 8}
        bleedPx={props.bleedPx}
        showCropMarks={props.showCropMarks}
        showHairlines={props.showGridHairlines}
        hairlineColor={tok.border}
        cropMarkColor={heroInk}
        background={tok.paper}
      >
        {/* Top Running Swiss Folio Header */}
        <GridCell
          col={[1, 9]}
          row={[1, 1]}
          role="text"
          justify="space-between"
          style={{ borderTop: `3px solid ${heroInk}`, paddingTop: Math.round(10 * scale) }}
        >
          <div
            style={{
              font: `700 ${Math.max(11, Math.round(13 * scale))}px/1.2 ${fonts.mono}`,
              letterSpacing: "0.2em",
              color: tok.accent,
              textTransform: "uppercase",
            }}
          >
            {props.kicker}
          </div>
          <div
            style={{
              font: `500 ${Math.max(11, Math.round(12 * scale))}px/1.2 ${fonts.mono}`,
              letterSpacing: "0.1em",
              color: tok.inkMuted,
            }}
          >
            {spec.name.toUpperCase()} — {spec.location}
          </div>
        </GridCell>

        {/* Top-Right Rotary Stamp Seal */}
        <GridCell col={[10, 12]} row={[1, 2]} role="badge" align="flex-end" justify="flex-start">
          <RotarySeal
            text={`${spec.name.toUpperCase()} · ${spec.domain.toUpperCase()} · `}
            centerLabel={props.issueBadge}
            color={tok.accent}
            fontFamily={fonts.mono}
            size={Math.round(Math.min(138, minDim * 0.14))}
          />
        </GridCell>

        {/* Asymmetric Flush-Left Swiss Display Title */}
        <GridCell
          col={isPortrait ? [1, 11] : [1, 6]}
          row={isPortrait ? [2, 4] : [2, 5]}
          role="headline"
          justify="center"
        >
          <AutoFitHeadline
            text={props.headline}
            fontFamily={fonts.display}
            fontWeight={800}
            maxWidth={Math.round((isPortrait ? width * 0.78 : width * 0.44))}
            minSize={Math.round(42 * scale)}
            maxSize={Math.round(128 * scale)}
            letterSpacing="-0.03em"
            accentMode="color"
            accentColor={tok.accent}
            style={{ color: heroInk }}
          />
          <div
            style={{
              font: `450 ${Math.max(14, Math.round(20 * scale))}px/1.42 ${fonts.body}`,
              color: tok.inkMuted,
              marginTop: Math.round(16 * scale),
              maxWidth: Math.round(width * (isPortrait ? 0.72 : 0.4)),
            }}
          >
            {props.subheadline}
          </div>
        </GridCell>

        {/* Graphic Shader Artwork Plate (Halftone / Risograph / Bayer Dither) */}
        <GridCell
          col={isPortrait ? [1, 12] : [7, 12]}
          row={isPortrait ? [5, 9] : [3, 7]}
          role="subject"
          style={{ overflow: "hidden", border: `1.5px solid ${heroInk}` }}
        >
          <GraphicImageShader
            src={props.imageSrc}
            effect={props.surfaceEffect}
            paperColor={tok.paper}
            inkA={heroInk}
            inkB={tok.accent}
            frequency={108}
          />
        </GridCell>

        {/* Bottom-Left Structured Metadata Spec Table */}
        <GridCell
          col={isPortrait ? [1, 9] : [1, 5]}
          row={isPortrait ? [10, 12] : [6, 8]}
          role="text"
          justify="flex-end"
        >
          <EditorialSpecTable
            rows={props.specs}
            inkColor={heroInk}
            mutedColor={tok.inkMuted}
            borderColor={tok.border}
            monoFont={fonts.mono}
          />
        </GridCell>

        {/* Bottom-Right Scannable Vector QR Block */}
        <GridCell
          col={isPortrait ? [10, 12] : [6, 6]}
          row={isPortrait ? [10, 12] : [7, 8]}
          role="qr"
          align="flex-end"
          justify="flex-end"
        >
          <div
            style={{
              padding: Math.max(8, Math.round(8 * scale)),
              background: tok.paper,
              border: `1.5px solid ${heroInk}`,
              width: Math.round(minDim * 0.095),
              height: Math.round(minDim * 0.095),
              boxSizing: "content-box",
            }}
          >
            <QrCodeSvg
              value={qrPayload}
              size={Math.round(minDim * 0.095)}
              fgColor={heroInk}
              bgColor={tok.paper}
            />
          </div>
        </GridCell>
      </SwissGrid>
    );
  }

  // ── Archetype 2: Modern Product / SaaS Bento Architecture over Fluid Mesh Gradient ──
  if (props.archetype === "bento-launch") {
    const meshColors: [string, string, string, string] =
      activeMode === "dark"
        ? [palette.neutral[950], palette.brand[900], palette.accent[900], palette.neutral[900]]
        : [palette.neutral[50], palette.brand[100], palette.accent[100], palette.neutral[100]];
    const cardSurface =
      activeMode === "dark" ? "rgba(17, 20, 30, 0.78)" : "rgba(250, 248, 244, 0.84)";

    return (
      <SwissGrid
        cols={12}
        rows={8}
        bleedPx={props.bleedPx}
        showCropMarks={props.showCropMarks}
        background={tok.paper}
      >
        <MeshGradientStage colors={meshColors} />

        {/* Hero Left Bento Card */}
        <GridCell col={[1, 7]} row={[1, 5]} role="headline">
          <BentoCard
            kicker={`${spec.name.toUpperCase()} · ${props.kicker}`}
            title={props.headline}
            body={props.subheadline}
            surfaceColor={cardSurface}
            borderColor={tok.border}
            inkColor={tok.ink}
            mutedColor={tok.inkMuted}
            accentColor={tok.accent}
            displayFont={fonts.display}
            bodyFont={fonts.body}
            monoFont={fonts.mono}
            titleSize={Math.max(44, Math.round(62 * scale))}
            bodySize={Math.max(16, Math.round(20 * scale))}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                marginTop: 14,
                font: `600 12px/1 ${fonts.mono}`,
                letterSpacing: "0.14em",
                color: tok.accent,
              }}
            >
              <span>{spec.domain.toUpperCase()}</span>
              <span>→</span>
            </div>
          </BentoCard>
        </GridCell>

        {/* Top-Right Fluted Glass Visual Card */}
        <GridCell
          col={[8, 12]}
          row={[1, 5]}
          role="subject"
          style={{
            borderRadius: 20,
            overflow: "hidden",
            border: `1px solid ${tok.border}`,
          }}
        >
          <GraphicImageShader
            src={props.imageSrc}
            effect="fluted-glass"
            paperColor={tok.paper}
            inkA={palette.brand[700]}
            inkB={tok.accent}
            frequency={64}
          />
        </GridCell>

        {/* Bottom Row: 3 Metric Bento Cards */}
        {props.bentoItems.slice(0, 3).map((item, idx) => {
          const cStart = idx * 4 + 1;
          const cEnd = cStart + 3;
          return (
            <GridCell key={idx} col={[cStart, cEnd]} row={[6, 8]} role="text">
              <BentoCard
                kicker={item.kicker}
                metric={item.metric}
                title={item.title}
                body={item.body}
                surfaceColor={cardSurface}
                borderColor={tok.border}
                inkColor={tok.ink}
                mutedColor={tok.inkMuted}
                accentColor={tok.accent}
                displayFont={fonts.display}
                bodyFont={fonts.body}
                monoFont={fonts.mono}
              />
            </GridCell>
          );
        })}
      </SwissGrid>
    );
  }

  // ── Archetype 3: Risograph 2-Ink Zine / Monograph Print Cover ──
  if (props.archetype === "risograph-zine") {
    const risoBlue = palette.brand[600];
    const risoCoral = palette.accent[500];
    const zinePaper = "#f2ece0";
    const zineInk = ensureApcaContrast(risoBlue, zinePaper, 72).hex;

    return (
      <SwissGrid
        cols={12}
        rows={10}
        bleedPx={props.bleedPx}
        showCropMarks={props.showCropMarks}
        cropMarkColor={zineInk}
        background={zinePaper}
      >
        {/* Outer Double Print Registration Frame */}
        <GridCell
          col={[1, 12]}
          row={[1, 10]}
          role="decor"
          style={{
            border: `2px solid ${zineInk}`,
            pointerEvents: "none",
          }}
        >
          <div />
        </GridCell>

        <GridCell
          col={[2, 11]}
          row={[1, 2]}
          role="text"
          justify="center"
          style={{ borderBottom: `1.5px solid ${zineInk}` }}
        >
          <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ font: `700 13px/1 ${fonts.mono}`, letterSpacing: "0.2em", color: zineInk }}>
              {spec.name.toUpperCase()}
            </span>
            <span style={{ font: `700 13px/1 ${fonts.mono}`, letterSpacing: "0.2em", color: risoCoral }}>
              {props.issueBadge} · RISOGRAPH EDITION
            </span>
          </div>
        </GridCell>

        <GridCell
          col={[2, 11]}
          row={[3, 7]}
          role="subject"
          style={{ overflow: "hidden", border: `1.5px solid ${risoCoral}` }}
        >
          <GraphicImageShader
            src={props.imageSrc}
            effect="risograph"
            paperColor={zinePaper}
            inkA={zineInk}
            inkB={risoCoral}
          />
        </GridCell>

        <GridCell col={[2, 9]} row={[8, 10]} role="headline" justify="center">
          <AutoFitHeadline
            text={props.headline}
            fontFamily={fonts.display}
            fontWeight={750}
            maxWidth={Math.round(width * 0.56)}
            minSize={Math.round(34 * scale)}
            maxSize={Math.round(88 * scale)}
            accentMode="color"
            accentColor={risoCoral}
            style={{ color: zineInk }}
          />
          <div
            style={{
              font: `450 ${Math.max(13, Math.round(17 * scale))}px/1.38 ${fonts.body}`,
              color: zineInk,
              opacity: 0.86,
              marginTop: 10,
            }}
          >
            {props.subheadline}
          </div>
        </GridCell>

        <GridCell col={[10, 11]} row={[8, 10]} role="badge" align="flex-end" justify="center">
          <RotarySeal
            text="SOY INK RISOGRAPH · TWO PLATE · "
            centerLabel={props.issueBadge}
            color={risoCoral}
            fontFamily={fonts.mono}
            size={Math.round(Math.min(118, minDim * 0.13))}
          />
        </GridCell>
      </SwissGrid>
    );
  }

  // ── Archetype 4: High-CTR Asymmetric YouTube Thumbnail / OpenGraph Card ──
  return (
    <SwissGrid cols={12} rows={8} background={palette.dark.paper}>
      {/* Right Half Duotone / Bayer-Dither Visual Bleed */}
      <div
        data-design-role="subject"
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          width: "52%",
          height: "100%",
          overflow: "hidden",
        }}
      >
        <GraphicImageShader
          src={props.imageSrc}
          effect={props.surfaceEffect}
          paperColor={palette.accent[200]}
          inkA={palette.dark.paper}
          inkB={palette.brand[500]}
          frequency={68}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(90deg, ${palette.dark.paper} 0%, transparent 38%)`,
          }}
        />
      </div>

      <GridCell col={[1, 7]} row={[2, 7]} role="headline" justify="center">
        <div
          style={{
            display: "inline-block",
            padding: "7px 14px",
            borderRadius: 999,
            background: palette.dark.accent,
            color: palette.dark.paper,
            font: `800 13px/1 ${fonts.mono}`,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            marginBottom: 18,
          }}
        >
          {props.kicker}
        </div>
        <AutoFitHeadline
          text={props.headline}
          fontFamily={fonts.display}
          fontWeight={800}
          maxWidth={Math.round(width * 0.5)}
          minSize={44}
          maxSize={106}
          letterSpacing="-0.025em"
          accentMode="color"
          accentColor={palette.dark.accent}
          style={{ color: palette.dark.ink }}
        />
        <div
          style={{
            font: `500 22px/1.36 ${fonts.body}`,
            color: palette.dark.inkMuted,
            marginTop: 16,
            maxWidth: Math.round(width * 0.46),
          }}
        >
          {props.subheadline}
        </div>
      </GridCell>
    </SwissGrid>
  );
};
