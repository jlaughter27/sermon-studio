import React, { useMemo } from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { z } from "zod";
import { AutoFitHeadline } from "../core/AutoFitText";
import { useChoreography, useHoldMode } from "../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, useTimeline } from "../core/constants";
import { DepthPlateStage } from "../core/DepthPlateStage";
import { FONTS } from "../core/fonts";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
} from "../core/Materials";
import { QrCodeSvg } from "../core/QrCodeSvg";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { MeasuredScriptureBlock, TYPE_PROFILES } from "../core/TypeSystem";
import { CountUp, LiningNumeral } from "../core/Typography";
import { FOUNDRY_FONTS } from "../library/tokens/foundryFonts";
import {
  ADVENT_TYPE,
  AdventHandSketchedStars,
  AdventInterlockedWordmark,
  AdventTypeStage,
  AdventZigZagFlourish,
} from "../library/stages/AdventTypeStage";

// ─── AT-01: Hymnal-Knockout Interlocked Wordmark + Brushed Gold Script ───────
export const AT01Schema = z.object({
  kicker: z.string().default("ADVENT SERIES · WEEK THREE"),
  leadScript: z.string().default("A thrill of"),
  heroWord: z.string().default("HOPE"),
  subtitle: z.string().default("The weary world rejoices — how Christ breaks into our waiting."),
  reference: z.string().default("ROMANS 15:13 · ESV"),
  showGuides: z.boolean().default(false),
});

export const AT01_HymnalKnockoutHero: React.FC<z.infer<typeof AT01Schema>> = (raw) => {
  const props = AT01Schema.parse(raw);
  const ch = useChoreography("reverent");

  return (
    <AdventTypeStage ground="crimson" stars seed={101}>
      <SafeBox showGuides={props.showGuides}>
        <MaskedLine delay={4} duration={24} distance={20}>
          <div
            style={{
              font: `600 15px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.26em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            {props.kicker}
          </div>
        </MaskedLine>

        {/* Overlapping Brushed Gold Script (just like `A thrill of HOPE` in the pack!) */}
        <div style={{ marginBottom: -22, zIndex: 2 }}>
          <CalligraphyWrite
            text={props.leadScript}
            size={68}
            delay={10}
            duration={42}
            variant="gold"
          />
        </div>

        {/* Giant Interlocked Roman Capitals filled with Vintage Carol Hymnal Print */}
        <div style={{ transform: `scale(${ch.holdBreath})` }}>
          <AdventInterlockedWordmark
            word={props.heroWord}
            size={156}
            fillMode="hymnal-knockout"
            delay={12}
          />
        </div>

        <AdventZigZagFlourish width={380} delay={28} style={{ marginTop: 4 }} />

        <MaskedLine delay={34} duration={28} distance={24}>
          <div
            style={{
              font: `450 26px/1.36 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
              color: ADVENT_TYPE.CREAM,
              marginTop: 14,
              maxWidth: 780,
            }}
          >
            {props.subtitle}
          </div>
        </MaskedLine>

        <MaskedLine delay={44} duration={24} distance={16}>
          <div
            style={{
              marginTop: 18,
              padding: "7px 20px",
              border: `1px solid rgba(245, 225, 164, 0.45)`,
              background: "rgba(56, 8, 2, 0.26)",
              font: `600 13px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.22em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
            }}
          >
            {props.reference}
          </div>
        </MaskedLine>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-02: 4-Sided Crinkled Gold-Foil Deckle Frame & Cotton-Cream Scripture ─
export const AT02Schema = z.object({
  kicker: z.string().default("PROPHETIC PROMISE · VERBATIM SCRIPTURE"),
  scripture: z
    .string()
    .default(
      "[14] Therefore the Lord himself will give you a sign. Behold, the virgin shall conceive and bear a son, and shall call his name *Immanuel*."
    ),
  reference: z.string().default("ISAIAH 7:14 · ESV"),
  showGuides: z.boolean().default(false),
});

export const AT02_CrinkledGoldCreamScripture: React.FC<z.infer<typeof AT02Schema>> = (raw) => {
  const props = AT02Schema.parse(raw);
  const ch = useChoreography("reverent");
  const ruleW = 56 * ch.beat("detail", 0.9);

  return (
    <AdventTypeStage ground="cream" goldDeckleFrame frameInset={28} stars seed={102} vignette={0.18}>
      <SafeBox showGuides={props.showGuides} style={{ padding: "0 34px" }}>
        <MaskedLine delay={6} duration={24} distance={18}>
          <div
            style={{
              font: `700 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.24em",
              color: ADVENT_TYPE.CRIMSON,
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            {props.kicker}
          </div>
        </MaskedLine>

        <MaskedLine delay={14} duration={32} distance={44}>
          <MeasuredScriptureBlock
            text={props.scripture}
            fontFamily={FOUNDRY_FONTS.BOSKA}
            fontWeight={500}
            lineHeight={1.24}
            minSize={30}
            maxSize={54}
            maxHeight={310}
            quotes
            align="center"
            accentMode="color"
            accentColor={ADVENT_TYPE.CRIMSON}
            color={ADVENT_TYPE.INK_DARK}
          />
        </MaskedLine>

        <MaskedLine delay={36} duration={26} distance={18}>
          <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: ruleW, height: 1.6, background: ADVENT_TYPE.CRIMSON }} />
            <span
              style={{
                font: `700 16px/1 ${FONTS.CINEMA}`,
                letterSpacing: "0.24em",
                color: ADVENT_TYPE.CRIMSON,
              }}
            >
              {props.reference}
            </span>
            <div style={{ width: ruleW, height: 1.6, background: ADVENT_TYPE.CRIMSON }} />
          </div>
        </MaskedLine>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-03: Crimson-to-Peacock-Teal Sweeping Deckle Paper Tear Contrast ──────
export const AT03Schema = z.object({
  leftKicker: z.string().default("OUR WORLD'S RUSH"),
  leftTitle: z.string().default("EXHAUSTION"),
  leftScript: z.string().default("striving in the dark"),
  rightKicker: z.string().default("CHRIST'S ADVENT"),
  rightTitle: z.string().default("STILLNESS"),
  rightScript: z.string().default("peace on earth"),
  showGuides: z.boolean().default(false),
});

export const AT03_CrimsonToTealDeckleTear: React.FC<z.infer<typeof AT03Schema>> = (raw) => {
  const props = AT03Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const ch = useChoreography("editorial");
  const safe = useSafeBox();
  const uid = React.useId().replace(/:/g, "");
  const tealClipId = `at03-teal-${uid}`;

  const sweep = ch.springIn(36, { damping: 19, stiffness: 80, mass: 1 });
  const seamX = interpolate(sweep, [0, 1], [width + 60, width * 0.5]);
  const colW = Math.round(safe.width * 0.46);

  const { goldLipD, tealSheetD } = useMemo(() => {
    const segs = 96;
    const goldPts: string[] = [];
    const tealPts: string[] = [];
    const drift = Math.cos(TAU * t) * 0.05;
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const y = -16 + s * (height + 32);
      const wave =
        noise2D("at03-w", s * 3.2, drift) * 18 +
        noise2D("at03-f", s * 22.0, 1.3) * 5.5;
      const x = seamX + wave - (s - 0.5) * 44; // Subtle editorial diagonal slant!
      goldPts.push(`${i === 0 ? "M" : "L"} ${(x - 7).toFixed(1)} ${y.toFixed(1)}`);
      tealPts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    const tail = `L ${width + 40} ${height + 20} L ${width + 40} -20 Z`;
    return {
      goldLipD: `${goldPts.join(" ")} ${tail}`,
      tealSheetD: `${tealPts.join(" ")} ${tail}`,
    };
  }, [seamX, width, height, t]);

  return (
    <AdventTypeStage ground="crimson" stars={false} seed={103}>
      {/* Left Column on Crimson Rag */}
      <div
        style={{
          position: "absolute",
          left: safe.left,
          top: safe.top,
          width: colW,
          height: safe.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <MaskedLine delay={6} duration={22} distance={20}>
          <div
            style={{
              font: `600 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.22em",
              color: ADVENT_TYPE.CREAM_MUTED,
              marginBottom: 14,
            }}
          >
            {props.leftKicker}
          </div>
        </MaskedLine>
        <MaskedLine delay={12} duration={28} distance={48}>
          <AutoFitHeadline
            text={props.leftTitle}
            fontFamily={FONTS.CINEMA}
            fontWeight={600}
            maxWidth={colW - 24}
            minSize={36}
            maxSize={68}
            style={{ color: ADVENT_TYPE.CREAM }}
          />
        </MaskedLine>
        <div style={{ marginTop: 14 }}>
          <CalligraphyWrite text={props.leftScript} size={52} delay={22} duration={34} variant="cream" />
        </div>
      </div>

      {/* Sweeping Torn Peacock-Teal Rag Sheet with Exposed 24k Gold Deckle Lip */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id={tealClipId}>
            <path d={tealSheetD} />
          </clipPath>
        </defs>
        <path d={goldLipD} fill={ADVENT_TYPE.GOLD} />
        <g clipPath={`url(#${tealClipId})`}>
          <rect x={0} y={0} width={width} height={height} fill={ADVENT_TYPE.TEAL} />
          <image
            href={staticFile("local/advent-type/paper-teal.jpg")}
            x={0}
            y={0}
            width={width}
            height={height}
            preserveAspectRatio="xMidYMid slice"
          />
        </g>
      </svg>

      <AdventHandSketchedStars color={ADVENT_TYPE.GOLD_BRIGHT} seed={303} />

      {/* Right Column on Peacock Teal Rag */}
      <div
        style={{
          position: "absolute",
          left: Math.round(width * 0.5 + safe.width * 0.035),
          top: safe.top,
          width: colW,
          height: safe.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <MaskedLine delay={48} duration={22} distance={20}>
          <div
            style={{
              font: `600 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.22em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
              marginBottom: 14,
            }}
          >
            {props.rightKicker}
          </div>
        </MaskedLine>
        <MaskedLine delay={54} duration={28} distance={48}>
          <AutoFitHeadline
            text={props.rightTitle}
            fontFamily={FONTS.CINEMA}
            fontWeight={700}
            maxWidth={colW - 24}
            minSize={36}
            maxSize={68}
            style={{ color: ADVENT_TYPE.CREAM }}
          />
        </MaskedLine>
        <div style={{ marginTop: 10 }}>
          <CalligraphyWrite text={props.rightScript} size={54} delay={62} duration={36} variant="gold" />
        </div>
        <AdventZigZagFlourish width={220} delay={68} style={{ marginTop: 2 }} />
      </div>

      {props.showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AdventTypeStage>
  );
};

// ─── AT-04: Charcoal Letterpress Hymnal Ground & Gold-Foil Clause Spotlight ──
export const AT04Schema = z.object({
  kicker: z.string().default("ZECHARIAH'S SONG · DAWN MERCY"),
  clauses: z
    .array(z.string())
    .default([
      "Because of the *tender mercy* of our God,",
      "whereby the *sunrise* shall visit us from on high",
      "to guide our feet into the *way of peace*.",
    ]),
  reference: z.string().default("LUKE 1:78–79 · ESV"),
  showGuides: z.boolean().default(false),
});

export const AT04_CharcoalHymnalSpotlight: React.FC<z.infer<typeof AT04Schema>> = (raw) => {
  const props = AT04Schema.parse(raw);
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  return (
    <AdventTypeStage ground="hymnal-charcoal" stars seed={104} vignette={0.44}>
      {/* Subtle Center Reading Cushion over the Vintage Hymnal Newsprint */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 46% 68% at 50% 50%, rgba(25, 26, 22, 0.72) 0%, rgba(25, 26, 22, 0.25) 70%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox
        showGuides={props.showGuides}
        style={{ alignItems: "flex-start", textAlign: "left", padding: "0 38px" }}
      >
        <MaskedLine delay={6} duration={22} distance={18}>
          <div
            style={{
              font: `600 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.24em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
              marginBottom: 24,
            }}
          >
            {props.kicker}
          </div>
        </MaskedLine>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {props.clauses.map((line, i) => {
            const delay = 14 + i * 16;
            const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - delay) / 28));
            const parts = line.split(/(\*[^*]+\*)/g);
            return (
              <div
                key={i}
                style={{
                  font: `450 40px/1.28 ${FOUNDRY_FONTS.BOSKA}`,
                  color: ADVENT_TYPE.CREAM,
                  paddingLeft: i * 26,
                  opacity: p,
                  transform: `translateX(${((1 - p) * 24).toFixed(1)}px)`,
                }}
              >
                {parts.map((seg, si) => {
                  if (seg.startsWith("*") && seg.endsWith("*") && seg.length > 2) {
                    return (
                      <GoldFoilText key={si} style={{ fontWeight: 700, fontStyle: "italic" }}>
                        {seg.slice(1, -1)}
                      </GoldFoilText>
                    );
                  }
                  return <React.Fragment key={si}>{seg}</React.Fragment>;
                })}
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 28 }}>
          <AdventZigZagFlourish width={240} delay={52} />
          <span
            style={{
              font: `600 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.22em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 54) / 22)),
            }}
          >
            {props.reference}
          </span>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-05: Peacock Teal Crinkled-Gold Frame & Living 5-Candle Advent Wreath ─
export const AT05Schema = z.object({
  litCandles: z.number().int().min(1).max(5).default(3),
  headline: z.string().default("LIGHT IN THE DARKNESS"),
  script: z.string().default("Hope · Peace · Joy · Love"),
  reference: z.string().default("JOHN 1:5 · THE LIGHT SHINES ON"),
  showGuides: z.boolean().default(false),
});

export const AT05_TealGoldWreathCandles: React.FC<z.infer<typeof AT05Schema>> = (raw) => {
  const props = AT05Schema.parse(raw);
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const labels = ["HOPE", "PEACE", "CHRIST", "JOY", "LOVE"];
  const heights = [76, 86, 114, 86, 76];
  // Lit mapping: 1=Hope, 2=+Peace, 3=+Joy, 4=+Love, 5=+Christ center
  const isCandleLit = (idx: number) => {
    const order = [0, 1, 3, 4, 2]; // Christ candle (idx 2) lights on week 5 / Christmas Eve
    return order.indexOf(idx) < props.litCandles;
  };

  return (
    <AdventTypeStage ground="teal" goldDeckleFrame frameInset={26} stars seed={105}>
      <SafeBox showGuides={props.showGuides}>
        {/* 5 Mid-Century Taper Candles with Organic Perlin Flames */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: 44,
            height: 176,
            marginBottom: 18,
          }}
        >
          {heights.map((h, idx) => {
            const rise = holdOnly ? 1 : easeOutExpo(clamp01((frame - idx * 6) / 30));
            const lit = isCandleLit(idx);
            const flameP = lit ? (holdOnly ? 1 : easeOutCubic(clamp01((frame - (18 + idx * 8)) / 24))) : 0;
            const sway = noise2D(`fl-${idx}`, Math.cos(TAU * t * 4), Math.sin(TAU * t * 4)) * 3.2;
            const flick = 0.9 + 0.1 * Math.sin(TAU * t * 6 + idx * 1.7);
            const isChrist = idx === 2;

            return (
              <div
                key={idx}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  transform: `translateY(${((1 - rise) * 28).toFixed(1)}px)`,
                  opacity: rise,
                }}
              >
                {/* Radial Warm Candle Halo */}
                {flameP > 0.02 && (
                  <OpticalGlow
                    x={18}
                    y={-18}
                    radius={(isChrist ? 96 : 72) * flick}
                    color="255, 216, 128"
                    intensity={0.52 * flameP}
                  />
                )}

                {/* Living Teardrop Flame SVG */}
                <svg width={36} height={42} viewBox="-18 -36 36 42" style={{ overflow: "visible" }}>
                  {flameP > 0.02 && (
                    <g transform={`scale(${flameP.toFixed(3)})`}>
                      <path
                        d={`M 0 2 C -8 -6, -7 -20, ${sway.toFixed(1)} ${(-30 * flick).toFixed(1)} C 7 -20, 8 -6, 0 2 Z`}
                        fill={ADVENT_TYPE.GOLD_BRIGHT}
                      />
                      <path
                        d={`M 0 1 C -4 -5, -3 -14, ${(sway * 0.5).toFixed(1)} ${(-19 * flick).toFixed(1)} C 3 -14, 4 -5, 0 1 Z`}
                        fill="#fff8e3"
                      />
                    </g>
                  )}
                  <line x1={0} y1={2} x2={0} y2={7} stroke="#24201a" strokeWidth={1.6} />
                </svg>

                {/* Ivory Wax Taper + Brushed Gold Brass Holder */}
                <div
                  style={{
                    width: isChrist ? 30 : 22,
                    height: h,
                    borderRadius: "4px 4px 2px 2px",
                    background: lit
                      ? "linear-gradient(180deg, #fff9e6 0%, #e9dec4 100%)"
                      : "rgba(246, 247, 226, 0.22)",
                    border: `1px solid ${ADVENT_TYPE.GOLD}`,
                  }}
                />
                <div
                  style={{
                    width: isChrist ? 42 : 32,
                    height: 6,
                    borderRadius: 3,
                    background: ADVENT_TYPE.GOLD,
                  }}
                />
                <span
                  style={{
                    marginTop: 8,
                    font: `700 10.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                    letterSpacing: "0.18em",
                    color: lit ? ADVENT_TYPE.GOLD_BRIGHT : "rgba(246, 247, 226, 0.45)",
                  }}
                >
                  {labels[idx]}
                </span>
              </div>
            );
          })}
        </div>

        <MaskedLine delay={26} duration={28} distance={36}>
          <AutoFitHeadline
            text={props.headline}
            fontFamily={FONTS.CINEMA}
            fontWeight={600}
            minSize={42}
            maxSize={72}
            letterSpacing="0.06em"
            style={{ color: ADVENT_TYPE.CREAM }}
          />
        </MaskedLine>

        <div style={{ marginTop: 4 }}>
          <CalligraphyWrite text={props.script} size={56} delay={36} duration={40} variant="gold" />
        </div>

        <MaskedLine delay={46} duration={22} distance={16}>
          <div
            style={{
              marginTop: 10,
              font: `600 13px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.24em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
            }}
          >
            {props.reference}
          </div>
        </MaskedLine>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-06: Crimson Crinkled-Gold Hebrew/Greek Word Study Card ───────────────
export const AT06Schema = z.object({
  kicker: z.string().default("HEBREW WORD STUDY · MATTHEW 1:23"),
  hebrewWord: z.string().default("עִמָּנוּאֵל"),
  transliteration: z.string().default("ʻImmānûʼēl"),
  phonetic: z.string().default("im-mah-noo-ALE"),
  meaning: z
    .string()
    .default(
      "Literally “With us is *God*” — not a distant deity sending advice, but the Creator pitching His tent in human flesh."
    ),
  showGuides: z.boolean().default(false),
});

export const AT06_CrimsonFoilHebrewWordStudy: React.FC<z.infer<typeof AT06Schema>> = (raw) => {
  const props = AT06Schema.parse(raw);
  const ch = useChoreography("reverent");

  return (
    <AdventTypeStage ground="crimson" goldDeckleFrame frameInset={26} stars seed={106}>
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 44,
          textAlign: "left",
          padding: "0 28px",
        }}
      >
        {/* Left: Monumental RTL Hebrew Lemma + Phonetic Badge */}
        <div
          style={{
            flex: "0 0 41%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            padding: "28px 22px",
            background: "rgba(52, 8, 3, 0.34)",
            border: `1.5px solid rgba(245, 225, 164, 0.45)`,
            transform: `scale(${ch.holdBreath})`,
          }}
        >
          <MaskedLine delay={8} duration={30} distance={42}>
            <div
              style={{
                font: `700 94px/1.08 ${FOUNDRY_FONTS.HEBREW}`,
                color: ADVENT_TYPE.CREAM,
              }}
            >
              <bdi dir="rtl">{props.hebrewWord}</bdi>
            </div>
          </MaskedLine>

          <AdventZigZagFlourish width={220} delay={24} style={{ marginTop: 6 }} />

          <MaskedLine delay={26} duration={24} distance={18}>
            <div
              style={{
                font: `600 30px/1.2 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                color: ADVENT_TYPE.GOLD_BRIGHT,
                marginTop: 8,
              }}
            >
              {props.transliteration}
            </div>
          </MaskedLine>
          <div
            style={{
              marginTop: 10,
              font: `600 12.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.18em",
              color: ADVENT_TYPE.CREAM_MUTED,
            }}
          >
            /{props.phonetic}/
          </div>
        </div>

        {/* Right: Theological Meaning */}
        <div style={{ flex: 1 }}>
          <MaskedLine delay={6} duration={22} distance={18}>
            <div
              style={{
                font: `600 13.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.24em",
                color: ADVENT_TYPE.GOLD_BRIGHT,
                marginBottom: 18,
              }}
            >
              {props.kicker}
            </div>
          </MaskedLine>

          <MaskedLine delay={18} duration={32} distance={36}>
            <MeasuredScriptureBlock
              text={props.meaning}
              fontFamily={FOUNDRY_FONTS.BOSKA}
              fontWeight={450}
              lineHeight={1.32}
              maxWidth={520}
              maxHeight={280}
              minSize={24}
              maxSize={38}
              quotes={false}
              align="left"
              accentMode="foil"
              accentColor={ADVENT_TYPE.GOLD_BRIGHT}
              color={ADVENT_TYPE.CREAM}
            />
          </MaskedLine>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-07: Tri-Tone Paper Monolith 3-Point Sermon Architecture ──────────────
export const AT07Schema = z.object({
  kicker: z.string().default("SERMON OUTLINE · THREE MOVEMENTS OF ADVENT"),
  points: z
    .array(z.object({ num: z.string(), title: z.string(), body: z.string() }))
    .default([
      {
        num: "01",
        title: "PROMISED IN DARKNESS",
        body: "God speaks His clearest word when human strength runs out.",
      },
      {
        num: "02",
        title: "BORN IN HUMILITY",
        body: "The King arrives in a feeding trough so no one is beneath His reach.",
      },
      {
        num: "03",
        title: "RETURNING IN GLORY",
        body: "We wait with active hope because we know how the story ends.",
      },
    ]),
  showGuides: z.boolean().default(false),
});

export const AT07_TriTonePaperMonolithPoints: React.FC<z.infer<typeof AT07Schema>> = (raw) => {
  const props = AT07Schema.parse(raw);
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  const cardSkins = [
    {
      tex: "local/advent-type/paper-crimson.jpg",
      bg: ADVENT_TYPE.CRIMSON,
      ink: ADVENT_TYPE.CREAM,
      numCol: ADVENT_TYPE.GOLD_BRIGHT,
      border: ADVENT_TYPE.GOLD,
    },
    {
      tex: "local/advent-type/paper-teal.jpg",
      bg: ADVENT_TYPE.TEAL,
      ink: ADVENT_TYPE.CREAM,
      numCol: ADVENT_TYPE.GOLD_BRIGHT,
      border: ADVENT_TYPE.GOLD,
    },
    {
      tex: "local/advent-type/paper-cream.jpg",
      bg: ADVENT_TYPE.CREAM,
      ink: ADVENT_TYPE.INK_DARK,
      numCol: ADVENT_TYPE.CRIMSON,
      border: ADVENT_TYPE.GOLD_DEEP,
    },
  ];

  return (
    <AdventTypeStage ground="charcoal" stars seed={107}>
      <SafeBox showGuides={props.showGuides} style={{ justifyContent: "center", gap: 24 }}>
        <MaskedLine delay={4} duration={22} distance={18}>
          <div
            style={{
              font: `600 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.24em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
            }}
          >
            {props.kicker}
          </div>
        </MaskedLine>

        <div style={{ display: "flex", gap: 22, width: "100%", alignItems: "stretch" }}>
          {props.points.slice(0, 3).map((pt, i) => {
            const skin = cardSkins[i % cardSkins.length];
            const p = holdOnly ? 1 : easeOutExpo(clamp01((frame - (12 + i * 12)) / 34));
            return (
              <div
                key={i}
                style={{
                  position: "relative",
                  flex: 1,
                  minHeight: 330,
                  padding: "28px 24px",
                  background: skin.bg,
                  border: `1.5px solid ${skin.border}`,
                  boxShadow: "0 18px 38px rgba(0, 0, 0, 0.44)",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  textAlign: "left",
                  opacity: p,
                  transform: `translateY(${((1 - p) * 42).toFixed(1)}px)`,
                }}
              >
                <Img
                  src={staticFile(skin.tex)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
                <div style={{ position: "relative", zIndex: 1 }}>
                  <LiningNumeral
                    size={54}
                    color={skin.numCol}
                    fontFamily={FONTS.CINEMA}
                    style={{ fontWeight: 700 }}
                  >
                    {pt.num}
                  </LiningNumeral>
                  <div
                    style={{
                      width: 42,
                      height: 2,
                      background: skin.numCol,
                      margin: "14px 0 16px",
                    }}
                  />
                  <div
                    style={{
                      font: `700 22px/1.2 ${FONTS.CINEMA}`,
                      letterSpacing: "0.04em",
                      color: skin.ink,
                    }}
                  >
                    {pt.title}
                  </div>
                </div>

                <div
                  style={{
                    position: "relative",
                    zIndex: 1,
                    font: `450 19px/1.38 ${FOUNDRY_FONTS.NEWSREADER}`,
                    color: skin.ink,
                    opacity: 0.92,
                  }}
                >
                  {pt.body}
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-08: 700-Year Prophecy-to-Fulfillment Golden Arc on Cream & Crimson ───
export const AT08Schema = z.object({
  kicker: z.string().default("REDEMPTIVE TIMELINE · PROMISE KEPT"),
  leftScript: z.string().default("Foretold"),
  leftRef: z.string().default("MICAH 5:2"),
  leftBody: z.string().default("“From you, O Bethlehem, shall come forth for me one who is to be ruler.”"),
  yearsCount: z.number().default(700),
  yearsLabel: z.string().default("YEARS OF WAITING"),
  rightScript: z.string().default("Fulfilled"),
  rightRef: z.string().default("LUKE 2:11"),
  rightBody: z.string().default("“Unto you is born this day in the city of David a Savior, Christ the Lord.”"),
  showGuides: z.boolean().default(false),
});

export const AT08_CreamPromiseBridge: React.FC<z.infer<typeof AT08Schema>> = (raw) => {
  const props = AT08Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const ch = useChoreography("editorial");
  const holdOnly = useHoldMode();
  const arcP = ch.beat("body", 1.25);
  const cx = Math.round(width * 0.5);
  const cy = Math.round(height * 0.50);
  const span = Math.round(Math.min(215, width * 0.115));

  return (
    <AdventTypeStage ground="cream" goldDeckleFrame frameInset={26} stars seed={108} vignette={0.16}>
      {/* Parabolic Crimson Bridge Arc */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <DrawPath
          d={`M ${cx - span} ${cy} Q ${cx} ${cy - 108} ${cx + span} ${cy}`}
          progress={arcP}
          stroke={ADVENT_TYPE.CRIMSON}
          strokeWidth={2.6}
          spark
          sparkColor={ADVENT_TYPE.CRIMSON}
        />
        <circle cx={cx - span} cy={cy} r={5.5} fill={ADVENT_TYPE.CRIMSON} opacity={ch.beat("hero", 0.8)} />
        <circle cx={cx + span} cy={cy} r={5.5} fill={ADVENT_TYPE.TEAL} opacity={ch.beat("secondary", 0.8)} />
      </svg>

      <SafeBox showGuides={props.showGuides} style={{ justifyContent: "center", gap: 38, padding: "18px 20px" }}>
        <MaskedLine delay={4} duration={22} distance={16}>
          <div
            style={{
              font: `700 13.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.24em",
              color: ADVENT_TYPE.CRIMSON,
            }}
          >
            {props.kicker}
          </div>
        </MaskedLine>

        <div
          style={{
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 18,
          }}
        >
          {/* Left Promise Anchor */}
          <div style={{ width: "33%", textAlign: "center" }}>
            <CalligraphyWrite text={props.leftScript} size={56} delay={10} duration={34} variant="terracotta" />
            <div style={{ font: `700 30px/1.1 ${FONTS.CINEMA}`, color: ADVENT_TYPE.INK_DARK, marginTop: 4 }}>
              {props.leftRef}
            </div>
            <div
              style={{
                font: `450 20px/1.36 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                color: "#4a4338",
                marginTop: 10,
              }}
            >
              {props.leftBody}
            </div>
          </div>

          {/* Center Animated Year Counter */}
          <div style={{ width: "26%", textAlign: "center", marginTop: 48 }}>
            <LiningNumeral size={64} color={ADVENT_TYPE.CRIMSON} fontFamily={FONTS.CINEMA}>
              {holdOnly ? props.yearsCount : <CountUp target={props.yearsCount} startFrame={16} duration={44} comma={false} />}
            </LiningNumeral>
            <div
              style={{
                font: `700 11.5px/1.3 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.2em",
                color: ADVENT_TYPE.INK_DARK,
                marginTop: 8,
              }}
            >
              {props.yearsLabel}
            </div>
          </div>

          {/* Right Fulfillment Anchor */}
          <div style={{ width: "33%", textAlign: "center" }}>
            <CalligraphyWrite text={props.rightScript} size={56} delay={34} duration={34} variant="ink" />
            <div style={{ font: `700 30px/1.1 ${FONTS.CINEMA}`, color: ADVENT_TYPE.TEAL, marginTop: 4 }}>
              {props.rightRef}
            </div>
            <div
              style={{
                font: `450 20px/1.36 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                color: "#4a4338",
                marginTop: 10,
              }}
            >
              {props.rightBody}
            </div>
          </div>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ─── AT-09: 2.5D Depth-Parallax Lantern & Peacock-Teal Brushed Gold Reflection ─
export const AT09Schema = z.object({
  leadScript: z.string().default("Pause & Reflect"),
  question: z
    .string()
    .default("Where in your life do you need to stop striving and receive Christ’s *peace* today?"),
  subnote: z.string().default("BE STILL AND KNOW THAT I AM GOD · PSALM 46:10"),
  showGuides: z.boolean().default(false),
});

export const AT09_Depth25DTealLanternReflection: React.FC<z.infer<typeof AT09Schema>> = (raw) => {
  const props = AT09Schema.parse(raw);

  return (
    <DepthPlateStage
      plate="plates/bethlehem-lantern.jpg"
      parallax={0.028}
      focusDepth={0.48}
      aperture={0.0045}
      fogStrength={0.26}
      fogColor={[0.02, 0.24, 0.26]}
      lighting="candlelight"
      centerScrim="dark"
      particles
    >
      {/* Subtle Peacock-Teal Series Split-Tone Wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 80% 90% at 50% 50%, rgba(6, 89, 92, 0.22) 0%, rgba(12, 18, 18, 0.42) 100%)",
          mixBlendMode: "soft-light",
          pointerEvents: "none",
        }}
      />
      <AdventHandSketchedStars color={ADVENT_TYPE.GOLD_BRIGHT} opacity={0.76} seed={109} />

      <SafeBox showGuides={props.showGuides} style={{ padding: "0 46px" }}>
        <CalligraphyWrite text={props.leadScript} size={68} delay={8} duration={44} variant="gold" />
        <AdventZigZagFlourish width={260} delay={24} style={{ marginBottom: 20 }} />

        <MaskedLine delay={22} duration={32} distance={38}>
          <MeasuredScriptureBlock
            text={props.question}
            fontFamily={FOUNDRY_FONTS.BOSKA}
            fontWeight={500}
            lineHeight={1.26}
            minSize={28}
            maxSize={48}
            maxHeight={240}
            quotes={false}
            align="center"
            accentMode="foil"
            accentColor={ADVENT_TYPE.GOLD_BRIGHT}
            color={ADVENT_TYPE.CREAM}
          />
        </MaskedLine>

        <MaskedLine delay={42} duration={24} distance={16}>
          <div
            style={{
              marginTop: 26,
              font: `600 13px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: "0.24em",
              color: ADVENT_TYPE.GOLD_BRIGHT,
            }}
          >
            {props.subnote}
          </div>
        </MaskedLine>
      </SafeBox>
    </DepthPlateStage>
  );
};

// ─── AT-10: Peacock-Teal "Christmas Eve" Brush Script + Perforated QR Ticket ─
export const AT10Schema = z.object({
  scriptTitle: z.string().default("Christmas"),
  serifSub: z.string().default("EVE"),
  tagline: z.string().default("the savior is coming — invite someone you love"),
  serviceDate: z.string().default("DECEMBER 24"),
  serviceTimes: z.string().default("4:00 PM & 5:30 PM · CANDLELIGHT"),
  ctaLabel: z.string().default("SCAN FOR TIMES & RSVP →"),
  qrUrl: z.string().default("https://yourchurch.org/christmas"),
  showGuides: z.boolean().default(false),
});

export const AT10_TealChristmasEveTicketQR: React.FC<z.infer<typeof AT10Schema>> = (raw) => {
  const props = AT10Schema.parse(raw);
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const profile = TYPE_PROFILES["sacred-cinema"];
  const ticketP = holdOnly ? 1 : easeOutExpo(clamp01((frame - 16) / 34));

  return (
    <AdventTypeStage ground="teal" goldDeckleFrame frameInset={24} stars seed={110}>
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 38,
          padding: "0 20px",
        }}
      >
        {/* Left: Authentic `Christmas EVE` Brushed Gold Script + Zig-Zag Swash (matching `christmas_eve` ultra-wide!) */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "flex-start", textAlign: "left" }}>
          <div style={{ position: "relative", paddingBottom: 14 }}>
            <CalligraphyWrite
              text={props.scriptTitle}
              size={112}
              delay={6}
              duration={48}
              variant="gold"
            />
            <span
              style={{
                position: "absolute",
                right: 12,
                bottom: 0,
                font: `500 38px/1 ${FONTS.CINEMA}`,
                letterSpacing: "0.14em",
                color: ADVENT_TYPE.CREAM,
                opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 28) / 22)),
              }}
            >
              {props.serifSub}
            </span>
          </div>

          <AdventZigZagFlourish width={390} delay={28} />

          <MaskedLine delay={36} duration={24} distance={18}>
            <div
              style={{
                font: `450 24px/1.35 ${profile.body}`,
                color: ADVENT_TYPE.CREAM,
                marginTop: 14,
              }}
            >
              {props.tagline}
            </div>
          </MaskedLine>
        </div>

        {/* Right: Tactile Perforated Cotton-Cream Letterpress Ticket Stub + Scannable QR */}
        <div
          style={{
            width: 446,
            background: ADVENT_TYPE.CREAM,
            border: `2px solid ${ADVENT_TYPE.GOLD}`,
            boxShadow: "0 22px 46px rgba(0, 0, 0, 0.42)",
            padding: "24px 26px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            opacity: ticketP,
            transform: `translateX(${((1 - ticketP) * 36).toFixed(1)}px)`,
          }}
        >
          <div style={{ textAlign: "left", flex: 1 }}>
            <div
              style={{
                font: `700 11.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.2em",
                color: ADVENT_TYPE.TEAL,
                marginBottom: 8,
              }}
            >
              YOUR CHURCH
            </div>
            <div
              style={{
                font: `700 32px/1.05 ${FONTS.CINEMA}`,
                color: ADVENT_TYPE.CRIMSON,
              }}
            >
              {props.serviceDate}
            </div>
            <div
              style={{
                font: `600 13px/1.4 ${FOUNDRY_FONTS.GEIST_MONO}`,
                color: ADVENT_TYPE.INK_DARK,
                marginTop: 8,
              }}
            >
              {props.serviceTimes}
            </div>
            <div
              style={{
                marginTop: 16,
                paddingTop: 12,
                borderTop: `1.5px dashed rgba(6, 89, 92, 0.35)`,
                font: `700 11px/1.2 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.14em",
                color: ADVENT_TYPE.TEAL,
              }}
            >
              {props.ctaLabel}
            </div>
          </div>

          <div
            style={{
              width: 124,
              height: 124,
              padding: 8,
              background: ADVENT_TYPE.CREAM,
              border: `1.5px solid ${ADVENT_TYPE.INK_DARK}`,
              flexShrink: 0,
              boxSizing: "content-box",
            }}
          >
            <QrCodeSvg
              value={props.qrUrl}
              size={124}
              fgColor={ADVENT_TYPE.INK_DARK}
              bgColor={ADVENT_TYPE.CREAM}
            />
          </div>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

export const ADVENT_TYPE_10_VARIATIONS = [
  { id: "AT-01-Hymnal-Knockout-Title", comp: AT01_HymnalKnockoutHero, schema: AT01Schema },
  { id: "AT-02-Crinkled-Gold-Scripture", comp: AT02_CrinkledGoldCreamScripture, schema: AT02Schema },
  { id: "AT-03-Crimson-Teal-Deckle-Tear", comp: AT03_CrimsonToTealDeckleTear, schema: AT03Schema },
  { id: "AT-04-Charcoal-Hymnal-Spotlight", comp: AT04_CharcoalHymnalSpotlight, schema: AT04Schema },
  { id: "AT-05-Teal-Gold-Advent-Candles", comp: AT05_TealGoldWreathCandles, schema: AT05Schema },
  { id: "AT-06-Crimson-Hebrew-Word-Study", comp: AT06_CrimsonFoilHebrewWordStudy, schema: AT06Schema },
  { id: "AT-07-TriTone-Three-Points", comp: AT07_TriTonePaperMonolithPoints, schema: AT07Schema },
  { id: "AT-08-Cream-700Yr-Promise-Bridge", comp: AT08_CreamPromiseBridge, schema: AT08Schema },
  { id: "AT-09-25D-Teal-Lantern-Reflect", comp: AT09_Depth25DTealLanternReflection, schema: AT09Schema },
  { id: "AT-10-Christmas-Eve-Ticket-QR", comp: AT10_TealChristmasEveTicketQR, schema: AT10Schema },
] as const;
