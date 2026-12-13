import React from "react";
import { interpolate } from "remotion";
import { noise2D } from "@remotion/noise";
import { AdventBackdrop, ADVENT_COLORS } from "../core/AdventBackdrop";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
  TornPaperSheet,
} from "../core/Materials";
import {
  SAFE,
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../core/constants";

const { ORANGE, CREAM, INK_ON_CREAM, GOLD } = ADVENT_COLORS;

/**
 * S01 — Advent Hero Reimagined ("THE END / of the story")
 * Showcases: real 24k gold-foil texture shimmer, Tegaki true stroke-skeleton
 * calligraphy, curated optical display spacing (zero random jumping),
 * drawing filigree dividers, floating wing dust, and physical paper-print pass.
 */
export const S01_AdventHeroFoil: React.FC = () => {
  const { frame, t } = useTimeline();
  const ruleP = easeOutExpo((frame - 6) / 34);
  const titleScale = 1 + 0.014 * Math.sin(TAU * t);

  return (
    <AdventBackdrop tone="orange">
      {/* Subtle architectural foil hairline frame anchored cleanly outside text */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <DrawPath
          d="M 476 190 L 620 190"
          progress={ruleP}
          stroke={GOLD}
          strokeWidth={1.6}
          opacity={0.7}
        />
        <DrawPath
          d="M 1424 190 L 1280 190"
          progress={ruleP}
          stroke={GOLD}
          strokeWidth={1.6}
          opacity={0.7}
        />
        <DrawPath
          d="M 610 562 L 1290 562"
          progress={easeOutExpo((frame - 36) / 42)}
          stroke={GOLD}
          strokeWidth={1.2}
          opacity={0.48}
          spark
        />
      </svg>

      <SafeBox>
        <MaskedLine delay={4} duration={26} distance={28}>
          <div
            style={{
              font: `600 24px/1 ${FONTS.EDITORIAL}`,
              letterSpacing: 9,
              color: "#fae1bf",
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            Advent · Week One · Hope
          </div>
        </MaskedLine>

        {/* Optical, editorial wordmark — intentional rhythm, zero collisions */}
        <div
          style={{
            transform: `scale(${titleScale})`,
            display: "flex",
            alignItems: "baseline",
            justifyContent: "center",
            gap: 28,
          }}
        >
          <MaskedLine delay={10} duration={32} distance={110}>
            <span
              style={{
                font: `400 184px/0.92 ${FONTS.DISPLAY}`,
                color: CREAM,
                letterSpacing: -3,
                textShadow: "0 10px 28px rgba(72, 16, 2, 0.28)",
              }}
            >
              THE
            </span>
          </MaskedLine>
          <MaskedLine delay={17} duration={34} distance={110}>
            <span
              style={{
                font: `400 184px/0.92 ${FONTS.DISPLAY}`,
                color: CREAM,
                letterSpacing: -2,
                textShadow: "0 10px 28px rgba(72, 16, 2, 0.28)",
              }}
            >
              END
            </span>
          </MaskedLine>
        </div>

        {/* True stroke-skeleton calligraphy powered by Tegaki */}
        <div style={{ marginTop: 18 }}>
          <CalligraphyWrite
            text="of the story"
            size={96}
            delay={28}
            duration={58}
            variant="gold"
          />
        </div>
      </SafeBox>
    </AdventBackdrop>
  );
};

/**
 * S02 — Advent Torn Paper Contrast ("OPTIMISM" vs "HOPE")
 * Showcases: 220-point @remotion/noise photographic torn deckle-edge sheet,
 * velocity-calibrated sweep blur, golden flare on seam, and zero text overlap.
 */
export const S02_AdventTornContrast: React.FC = () => {
  const { frame, springIn } = useTimeline();
  const beat = 74;
  const sweep = springIn(beat, { damping: 18, stiffness: 75, mass: 1.0 });
  const prevSweep = frame > 0 ? clamp01((frame - 1 - beat) / 28) : 0;
  const vel = Math.abs(sweep - prevSweep);
  const blurPx = frame > beat && frame < beat + 24 ? Math.min(7, vel * 95) : 0;

  const seamX = interpolate(sweep, [0, 1], [1980, 950]);
  const leftShift = interpolate(sweep, [0, 1], [258, 0]);
  const leftScale = interpolate(sweep, [0, 1], [1.22, 1]);

  // Brief warm optical light flare as the seam settles
  const flareK = clamp01((frame - (beat + 10)) / 36);
  const flareAlpha = flareK > 0 && flareK < 1 ? Math.sin(Math.PI * flareK) * 0.55 : 0;

  return (
    <AdventBackdrop tone="orange" lyrics={false} sparkles={false} printPass={false}>
      {/* Left half: OPTIMISM */}
      <div
        style={{
          position: "absolute",
          left: SAFE.left,
          width: 478,
          top: SAFE.top,
          height: SAFE.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          transform: `translateX(${leftShift}px) scale(${leftScale})`,
        }}
      >
        <MaskedLine delay={6} duration={26} distance={50}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.SANS}`,
              letterSpacing: 6,
              color: "#f9d6af",
              textTransform: "uppercase",
              marginBottom: 14,
            }}
          >
            Temporary
          </div>
        </MaskedLine>
        <MaskedLine delay={12} duration={30} distance={76}>
          <div
            style={{
              font: `400 78px/1 ${FONTS.DISPLAY}`,
              color: CREAM,
              letterSpacing: -1,
            }}
          >
            OPTIMISM
          </div>
        </MaskedLine>
        <div style={{ marginTop: 22 }}>
          <CalligraphyWrite
            text="picks a date"
            size={56}
            delay={26}
            duration={40}
            variant="gold"
          />
        </div>
      </div>

      {/* Photographic multi-octave torn deckle-edge cream paper */}
      <TornPaperSheet id="s02-torn" seamX={seamX} seed={19} motionBlurPx={blurPx} />

      {/* Warm optical flare along tear seam */}
      {flareAlpha > 0.01 && (
        <OpticalGlow x={950} y={350} radius={280} color="255, 224, 150" intensity={flareAlpha} />
      )}

      {/* Right half: HOPE */}
      <div
        style={{
          position: "absolute",
          left: 982,
          width: 480,
          top: SAFE.top,
          height: SAFE.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <MaskedLine delay={beat + 12} duration={26} distance={40}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.SANS}`,
              letterSpacing: 6,
              color: "#a83816",
              textTransform: "uppercase",
              marginBottom: 14,
            }}
          >
            Unshakable
          </div>
        </MaskedLine>
        <MaskedLine delay={beat + 18} duration={30} distance={76}>
          <div
            style={{
              font: `400 94px/0.96 ${FONTS.DISPLAY}`,
              color: ORANGE,
              letterSpacing: -1,
            }}
          >
            HOPE
          </div>
        </MaskedLine>
        <div style={{ marginTop: 20 }}>
          <CalligraphyWrite
            text="trusts His word"
            size={56}
            delay={beat + 30}
            duration={44}
            variant="terracotta"
          />
        </div>
        <MaskedLine delay={beat + 50} duration={24} distance={22}>
          <div
            style={{
              font: `500 26px/1.3 ${FONTS.EDITORIAL_ITALIC}`,
              color: INK_ON_CREAM,
              marginTop: 8,
            }}
          >
            even in the delay.
          </div>
        </MaskedLine>
      </div>
    </AdventBackdrop>
  );
};

/**
 * S03 — Advent Bethlehem Star Reimagined
 * Showcases: self-drawing 8-ray compass star (@remotion/paths + tip spark),
 * true multi-stop optical radial bloom (no solid circle!), deliberate rhythmic
 * line breaks, and real 24k gold-foil word emphasis ("city").
 */
export const S03_AdventStarEmblem: React.FC = () => {
  const { frame, t } = useTimeline();
  const drawMain = easeOutExpo((frame - 4) / 48);
  const drawDiag = easeOutExpo((frame - 22) / 40);
  const fillP = easeOutCubic((frame - 36) / 28);
  const pulse = 1 + 0.035 * Math.sin(TAU * t * 2);

  // Elegant 4-point primary star + 4 diagonal secondary rays
  const starMain =
    "M 0 -106 L 11 -13 L 78 0 L 11 13 L 0 138 L -11 13 L -78 0 L -11 -13 Z";
  const diag1 = "M -42 -42 L 42 42";
  const diag2 = "M 42 -42 L -42 42";

  return (
    <AdventBackdrop tone="orange">
      {/* Multi-layer optical volumetric starlight bloom (zero hard circle edge!) */}
      <OpticalGlow x={950} y={205} radius={260} color="255, 224, 148" intensity={0.44 * drawMain} />
      <OpticalGlow x={950} y={205} radius={115} color="255, 246, 210" intensity={0.55 * fillP} />

      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id="star-foil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff3ca" />
            <stop offset="50%" stopColor="#e2b458" />
            <stop offset="100%" stopColor="#f9e4a4" />
          </linearGradient>
        </defs>
        <g transform={`translate(950 205) scale(${pulse})`}>
          <DrawPath d={diag1} progress={drawDiag} stroke={GOLD} strokeWidth={1.6} opacity={0.65} />
          <DrawPath d={diag2} progress={drawDiag} stroke={GOLD} strokeWidth={1.6} opacity={0.65} />
          <DrawPath
            d={starMain}
            progress={drawMain}
            stroke="#fae6a8"
            strokeWidth={2.6}
            spark
          />
          <path d={starMain} fill="url(#star-foil)" opacity={0.9 * fillP} />
          <circle r={6} fill="#fffdf2" opacity={0.9 * fillP} />
        </g>
      </svg>

      <SafeBox style={{ justifyContent: "flex-end", paddingBottom: 16 }}>
        <CalligraphyWrite
          text="the end of the story"
          size={60}
          delay={26}
          duration={46}
          variant="gold"
          style={{ marginBottom: 12 }}
        />

        <MaskedLine delay={38} duration={28} distance={56}>
          <div
            style={{
              font: `400 54px/1.18 ${FONTS.DISPLAY}`,
              color: CREAM,
              letterSpacing: -0.5,
            }}
          >
            What started in a manger
          </div>
        </MaskedLine>
        <MaskedLine delay={48} duration={28} distance={56}>
          <div
            style={{
              font: `400 54px/1.18 ${FONTS.DISPLAY}`,
              color: CREAM,
              letterSpacing: -0.5,
            }}
          >
            finishes in a{" "}
            <GoldFoilText style={{ fontStyle: "normal" }}>city.</GoldFoilText>
          </div>
        </MaskedLine>

        <MaskedLine delay={66} duration={28} distance={26}>
          <div
            style={{
              font: `500 30px/1.3 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#fce3c3",
              marginTop: 14,
            }}
          >
            Do you trust God to finish His story?
          </div>
        </MaskedLine>
      </SafeBox>
    </AdventBackdrop>
  );
};

/**
 * S04 — Advent Progressive Phrase Spotlight Scripture (Revelation 21:4–5 ESV)
 * Showcases: verbatim ESV visible from frame 0 (no reflow), warm reading-cadence
 * spotlight sweeping phrase-by-phrase to 100% rich letterpress ink, and crisp
 * sanctuary-legible small-caps scripture reference.
 */
const REV_PHRASES = [
  "He will wipe away every tear from their eyes,",
  "and death shall be no more, neither shall there be mourning, nor crying, nor pain anymore,",
  "for the former things have passed away.”",
  "And he who was seated on the throne said,",
  "“Behold, I am making all things new.”",
];

export const S04_AdventScriptureSpotlight: React.FC = () => {
  const { frame } = useTimeline();
  const ruleP = easeOutExpo((frame - 12) / 36);

  return (
    <AdventBackdrop tone="cream" lyrics sparkles dust>
      <SafeBox style={{ padding: "0 24px" }}>
        {/* Ornamental hairline + top label */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginBottom: 28,
            opacity: easeOutCubic((frame - 4) / 22),
          }}
        >
          <div
            style={{
              width: 72 * ruleP,
              height: 1.5,
              background: "#c98b2c",
            }}
          />
          <span
            style={{
              font: `600 20px/1 ${FONTS.EDITORIAL}`,
              letterSpacing: 7,
              color: "#a83816",
              textTransform: "uppercase",
            }}
          >
            Scripture · ESV
          </span>
          <div
            style={{
              width: 72 * ruleP,
              height: 1.5,
              background: "#c98b2c",
            }}
          />
        </div>

        {/* Full verbatim ESV with progressive phrase luminance spotlight */}
        <div
          style={{
            font: `500 41px/1.38 ${FONTS.EDITORIAL}`,
            color: INK_ON_CREAM,
            maxWidth: 970,
            textAlign: "center",
          }}
        >
          {REV_PHRASES.map((phrase, idx) => {
            const start = 14 + idx * 32;
            const p = easeOutCubic((frame - start) / 24);
            const isClimax = idx === REV_PHRASES.length - 1;
            return (
              <span
                key={idx}
                style={{
                  opacity: 0.34 + 0.66 * p,
                  color: isClimax && p > 0.3 ? ORANGE : INK_ON_CREAM,
                  fontWeight: isClimax ? 600 : 500,
                }}
              >
                {phrase}{" "}
              </span>
            );
          })}
        </div>

        {/* Crisp, sanctuary-readable small-caps reference (no illegible thin script numbers!) */}
        <MaskedLine delay={68} duration={26} distance={24}>
          <div
            style={{
              marginTop: 32,
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            <span
              style={{
                font: `600 25px/1 ${FONTS.CINEMA}`,
                letterSpacing: 6,
                color: ORANGE,
              }}
            >
              REVELATION 21:4–5
            </span>
          </div>
        </MaskedLine>
      </SafeBox>
    </AdventBackdrop>
  );
};

/**
 * S05 — Advent Week 2 Preview: PEACE (Animated Advent Wreath)
 * Showcases: 4 bespoke architectural candles, @remotion/noise organic flickering
 * multi-layer flames, real warm optical candlelight bloom on the paper, and
 * Tegaki calligraphy subtitle.
 */
export const S05_AdventWreathPeace: React.FC = () => {
  const { frame, t } = useTimeline();
  const litCount = 2; // Week 2: Hope + Peace lit

  return (
    <AdventBackdrop tone="orange">
      {/* Candlelight optical bloom behind the two lit wicks */}
      {[0, 1].map((i) => {
        const cx = 770 + i * 120;
        const flick =
          0.92 +
          0.08 *
            noise2D(`glow-${i}`, Math.cos(TAU * t * 3) * 1.4, Math.sin(TAU * t * 3) * 1.4);
        return (
          <OpticalGlow
            key={i}
            x={cx}
            y={152}
            radius={120 * flick}
            color="255, 226, 152"
            intensity={0.42 * easeOutCubic((frame - 16 - i * 14) / 24)}
          />
        );
      })}

      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id="candle-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#f3e6c8" />
            <stop offset="45%" stopColor="#fffaf0" />
            <stop offset="100%" stopColor="#dcc49a" />
          </linearGradient>
          <linearGradient id="flame-outer" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#ff9b26" />
            <stop offset="55%" stopColor="#ffd976" />
            <stop offset="100%" stopColor="#fff7d6" />
          </linearGradient>
        </defs>

        {/* Subtle golden horizon base arc */}
        <DrawPath
          d="M 670 302 Q 950 284 1230 302"
          progress={easeOutExpo((frame - 4) / 36)}
          stroke={GOLD}
          strokeWidth={2}
          opacity={0.75}
        />

        {[0, 1, 2, 3].map((i) => {
          const cx = 770 + i * 120;
          const h = i === 1 ? 116 : i === 0 ? 104 : 110;
          const yTop = 294 - h;
          const appear = easeOutExpo((frame - 8 - i * 7) / 24);
          const lit = i < litCount;
          const flameAppear = easeOutCubic((frame - 22 - i * 12) / 22);
          const sway =
            noise2D(`sway-${i}`, Math.cos(TAU * t * 3) * 1.6, Math.sin(TAU * t * 3) * 1.6) * 5;
          const stretch =
            1 +
            0.09 *
              noise2D(`str-${i}`, Math.cos(TAU * t * 4) * 1.8, Math.sin(TAU * t * 4) * 1.8);

          return (
            <g
              key={i}
              opacity={appear}
              transform={`translate(0 ${(1 - appear) * 20})`}
            >
              {/* Tapered candle body */}
              <rect
                x={cx - 18}
                y={yTop}
                width={36}
                height={h}
                rx={4}
                fill={lit ? "url(#candle-body)" : "none"}
                stroke={GOLD}
                strokeWidth={lit ? 1.5 : 2}
                opacity={lit ? 0.96 : 0.52}
              />
              {/* Wick */}
              <line
                x1={cx}
                y1={yTop}
                x2={cx}
                y2={yTop - 10}
                stroke={GOLD}
                strokeWidth={2}
                opacity={0.85}
              />
              {/* Organic multi-layer flame */}
              {lit && flameAppear > 0.01 && (
                <g
                  transform={`translate(${cx} ${yTop - 10}) scale(${flameAppear} ${
                    flameAppear * stretch
                  }) rotate(${sway})`}
                >
                  <path
                    d="M 0 -46 C 14 -28 15 -10 0 0 C -15 -10 -14 -28 0 -46 Z"
                    fill="url(#flame-outer)"
                  />
                  <path
                    d="M 0 -28 C 6.5 -17 7 -7 0 -2 C -7 -7 -6.5 -17 0 -28 Z"
                    fill="#fffef5"
                  />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      <SafeBox style={{ justifyContent: "flex-end", paddingBottom: 24 }}>
        <MaskedLine delay={28} duration={30} distance={92}>
          <div
            style={{
              font: `400 144px/0.94 ${FONTS.DISPLAY}`,
              color: CREAM,
              letterSpacing: 6,
              textShadow: "0 10px 26px rgba(72, 16, 2, 0.28)",
            }}
          >
            PEACE
          </div>
        </MaskedLine>
        <div style={{ marginTop: 12 }}>
          <CalligraphyWrite
            text="the second Sunday of Advent"
            size={62}
            delay={42}
            duration={54}
            variant="gold"
          />
        </div>
      </SafeBox>
    </AdventBackdrop>
  );
};

/**
 * S06 — Advent Promise → Fulfilled Timeline Bridge
 * Showcases: horizontal architectural arc drawn with @remotion/paths + moving
 * light spark, animated 400-year counter, and crisp two-beat storytelling.
 */
export const S06_AdventPromiseBridge: React.FC = () => {
  const { frame } = useTimeline();
  const arcP = easeInOutCubic((frame - 34) / 48);
  const yearCount = Math.round(400 * easeOutCubic((frame - 36) / 46));
  const leftP = easeOutExpo((frame - 6) / 28);
  const rightP = easeOutExpo((frame - 74) / 28);

  return (
    <AdventBackdrop tone="orange">
      {/* Golden arc connecting Malachi → Luke across 400 silent years */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <DrawPath
          d="M 795 340 Q 950 228 1105 340"
          progress={arcP}
          stroke={GOLD}
          strokeWidth={2.5}
          spark
        />
        {/* Anchor nodes */}
        <circle cx={795} cy={340} r={5} fill={GOLD} opacity={leftP} />
        <circle cx={1105} cy={340} r={5} fill={GOLD} opacity={rightP} />
      </svg>

      <SafeBox style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        {/* Left: Promise */}
        <div
          style={{
            width: 340,
            opacity: leftP,
            transform: `translateY(${(1 - leftP) * 26}px)`,
            textAlign: "center",
          }}
        >
          <CalligraphyWrite text="promised" size={56} delay={6} duration={34} variant="gold" />
          <div
            style={{
              font: `400 46px/1.1 ${FONTS.DISPLAY}`,
              color: CREAM,
              marginTop: 8,
            }}
          >
            Malachi 4:5–6
          </div>
          <div
            style={{
              font: `500 24px/1.35 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#fbe0be",
              marginTop: 10,
            }}
          >
            “I will send you Elijah the prophet…”
          </div>
        </div>

        {/* Center: 400 silent years counter */}
        <div
          style={{
            width: 280,
            textAlign: "center",
            marginTop: 58,
            opacity: easeOutCubic((frame - 34) / 22),
          }}
        >
          <div
            style={{
              font: `600 58px/1 ${FONTS.CINEMA}`,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <GoldFoilText>{yearCount}</GoldFoilText>
          </div>
          <div
            style={{
              font: `600 15px/1.3 ${FONTS.SANS}`,
              letterSpacing: 4,
              color: "#fae1bf",
              textTransform: "uppercase",
              marginTop: 8,
            }}
          >
            Silent Years
          </div>
        </div>

        {/* Right: Fulfilled */}
        <div
          style={{
            width: 340,
            opacity: rightP,
            transform: `translateY(${(1 - rightP) * 26}px)`,
            textAlign: "center",
          }}
        >
          <CalligraphyWrite text="fulfilled" size={56} delay={74} duration={34} variant="gold" />
          <div
            style={{
              font: `400 46px/1.1 ${FONTS.DISPLAY}`,
              color: CREAM,
              marginTop: 8,
            }}
          >
            Luke 1:16–17
          </div>
          <div
            style={{
              font: `500 24px/1.35 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#fbe0be",
              marginTop: 10,
            }}
          >
            “…in the spirit and power of Elijah.”
          </div>
        </div>
      </SafeBox>
    </AdventBackdrop>
  );
};
