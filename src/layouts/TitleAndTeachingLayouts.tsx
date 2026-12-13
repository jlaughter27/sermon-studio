import React from "react";
import { Img, interpolate, staticFile } from "remotion";
import { AutoFitHeadline, RichText, autoBodyFontSize } from "../core/AutoFitText";
import { useChoreography } from "../core/choreography";
import { EmblemVault } from "../core/EmblemVault";
import { GPU_FX, GpuLayer, KineticBlur } from "../core/GpuEffects";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
  TornPaperSheet,
} from "../core/Materials";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { SlideSpec } from "../core/schema";
import { TAU, clamp01, easeOutCubic } from "../core/constants";
import { ThemeStage, ThemeTokens } from "../themes";

export interface LayoutProps {
  slide: SlideSpec;
  theme: ThemeTokens;
}

// ─── 1. series-hero-foil ─────────────────────────────────────────────────────
export const SeriesHeroFoilLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const ruleP = ch.beat("kicker", 1.1);
  const bottomP = ch.beat("detail", 1.2);
  const shinePos = ch.foilSweep;
  const box = useSafeBox();
  const topRuleY = Math.round(box.top + box.height * 0.2);
  const botRuleY = Math.round(box.bottomY - box.height * 0.12);
  const cx = Math.round(ch.width * 0.5);
  const spanHalf = Math.round(Math.min(340, box.width * 0.33));

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <svg width={ch.width} height={ch.height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <DrawPath d={`M ${box.left + 38} ${topRuleY} L ${box.left + 182} ${topRuleY}`} progress={ruleP} stroke={accent} strokeWidth={1.6} opacity={0.72} />
        <DrawPath d={`M ${box.rightX - 38} ${topRuleY} L ${box.rightX - 182} ${topRuleY}`} progress={ruleP} stroke={accent} strokeWidth={1.6} opacity={0.72} />
        <DrawPath d={`M ${cx - spanHalf} ${botRuleY} L ${cx + spanHalf} ${botRuleY}`} progress={bottomP} stroke={accent} strokeWidth={1.2} opacity={0.48} spark />
      </svg>

      <SafeBox showGuides={slide.showGuides}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={26} distance={24}>
            <div
              style={{
                font: `600 22px/1 ${theme.kickerFont}`,
                letterSpacing: 8,
                color: theme.inkMuted(slide.tone),
                textTransform: "uppercase",
                marginBottom: 22,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        <GpuLayer
          width={980}
          height={210}
          effects={[
            GPU_FX.shine({
              progress: shinePos,
              angle: 28,
              haloIntensity: 0.22,
              coreIntensity: 0.32,
            }),
          ]}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${ch.holdBreath})`,
          }}
        >
          <MaskedLine delay={ch.beatStart("hero")} duration={32} distance={100}>
            <AutoFitHeadline
              text={slide.headline ?? "THE END"}
              fontFamily={theme.displayFont}
              fontWeight={theme.id === "editorial-swiss" ? 800 : 400}
              maxWidth={960}
              maxSize={178}
              style={{
                color: ink,
                textShadow: theme.isDark(slide.tone)
                  ? "0 10px 28px rgba(0, 0, 0, 0.34)"
                  : "none",
              }}
              accentMode={theme.accentMode(slide.tone)}
              accentColor={accent}
            />
          </MaskedLine>
        </GpuLayer>

        {slide.script && (
          <div style={{ marginTop: 8 }}>
            <CalligraphyWrite
              text={slide.script}
              size={90}
              delay={ch.beatStart("script")}
              duration={54}
              variant={theme.scriptVariant(slide.tone)}
            />
          </div>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 2. cinema-anamorphic ────────────────────────────────────────────────────
export const CinemaAnamorphicLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const flareP = ch.beat("hero", 1.2);
  const flareBreath = 0.85 + 0.15 * Math.sin(TAU * ch.t * 2);
  const tracking = 22 - 8 * ch.beat("hero", 1.4);

  return (
    <ThemeStage themeId="cinema-hebrews" tone="dark" plateVideo={slide.mediaSrc}>
      <div
        style={{
          position: "absolute",
          left: 350,
          top: 348,
          width: 1200,
          height: 3,
          background:
            "linear-gradient(90deg, transparent 0%, rgba(255,210,130,0.22) 22%, rgba(255,244,210,0.88) 50%, rgba(255,210,130,0.22) 78%, transparent 100%)",
          transform: `scaleX(${flareP})`,
          opacity: 0.72 * flareBreath,
          filter: "blur(1.2px)",
          mixBlendMode: "screen",
        }}
      />

      <SafeBox showGuides={slide.showGuides}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={22}>
            <div
              style={{
                font: `600 18px/1 ${theme.kickerFont}`,
                letterSpacing: 10,
                color: "#e8c488",
                textTransform: "uppercase",
                marginBottom: 24,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        <MaskedLine delay={ch.beatStart("hero")} duration={36} distance={88}>
          <AutoFitHeadline
            text={`*${(slide.headline ?? "HEBREWS").replace(/\*/g, "")}*`}
            fontFamily={theme.displayFont}
            fontWeight={700}
            maxWidth={960}
            maxSize={132}
            letterSpacing={`${tracking.toFixed(1)}px`}
            style={{
              paddingLeft: tracking,
              textShadow: "0 12px 44px rgba(0,0,0,0.72)",
            }}
            accentMode="foil"
          />
        </MaskedLine>

        {slide.body && (
          <MaskedLine delay={ch.beatStart("body")} duration={30} distance={28}>
            <div
              style={{
                font: `500 32px/1.25 ${theme.italicFont}`,
                color: "#f4ede2",
                letterSpacing: 1.5,
                marginTop: 22,
                textShadow: "0 4px 16px rgba(0,0,0,0.8)",
              }}
            >
              <RichText text={slide.body} accentMode="foil" />
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 3. emblem-wreath-hero ───────────────────────────────────────────────────
export const EmblemWreathHeroLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const emblem = slide.emblem === "none" ? "advent-wreath" : slide.emblem;

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ justifyContent: "center", gap: 6 }}>
        <EmblemVault
          emblem={emblem}
          color={accent}
          size={emblem === "advent-wreath" ? 210 : 175}
          litCandles={slide.litCandles ?? 2}
          delayFrames={ch.beatStart("wake")}
        />

        {slide.headline && (
          <MaskedLine delay={ch.beatStart("hero", 0.2)} duration={30} distance={84}>
            <AutoFitHeadline
              text={slide.headline}
              fontFamily={theme.displayFont}
              maxWidth={960}
              maxSize={136}
              letterSpacing="4px"
              style={{
                color: ink,
                textShadow: theme.isDark(slide.tone)
                  ? "0 10px 26px rgba(0,0,0,0.28)"
                  : "none",
              }}
              accentMode={theme.accentMode(slide.tone)}
              accentColor={accent}
            />
          </MaskedLine>
        )}

        {slide.lines && slide.lines.length > 0 && (
          <div style={{ marginTop: 4 }}>
            {slide.lines.map((line, i) => (
              <MaskedLine
                key={i}
                delay={ch.beatStart("body", i * 0.16)}
                duration={28}
                distance={48}
              >
                <div
                  style={{
                    font: `400 50px/1.18 ${theme.displayFont}`,
                    color: ink,
                  }}
                >
                  <RichText
                    text={line}
                    accentMode={theme.accentMode(slide.tone)}
                    accentColor={accent}
                  />
                </div>
              </MaskedLine>
            ))}
          </div>
        )}

        {slide.script && (
          <div style={{ marginTop: 6 }}>
            <CalligraphyWrite
              text={slide.script}
              size={60}
              delay={ch.beatStart("script", 0.25)}
              duration={48}
              variant={theme.scriptVariant(slide.tone)}
            />
          </div>
        )}

        {slide.followUp && (
          <MaskedLine delay={ch.beatStart("climax")} duration={26} distance={22}>
            <div
              style={{
                font: `500 28px/1.3 ${theme.italicFont}`,
                color: theme.inkMuted(slide.tone),
                marginTop: 10,
              }}
            >
              {slide.followUp}
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 4. pack-art-frame ───────────────────────────────────────────────────────
export const PackArtFrameLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const p = ch.beat("hero", 1.1);
  const zoom = 1 + 0.025 * (0.5 - 0.5 * Math.cos(TAU * ch.t));

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides}>
        {slide.mediaSrc ? (
          <div
            style={{
              width: 960,
              height: 520,
              borderRadius: 16,
              overflow: "hidden",
              opacity: p,
              transform: `scale(${(0.95 + 0.05 * p) * zoom})`,
              WebkitMaskImage:
                "radial-gradient(ellipse 52% 52% at 50% 50%, #000 76%, transparent 100%)",
              maskImage:
                "radial-gradient(ellipse 52% 52% at 50% 50%, #000 76%, transparent 100%)",
            }}
          >
            <Img
              src={staticFile(slide.mediaSrc)}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        ) : (
          <AutoFitHeadline
            text={slide.headline ?? "SERIES TITLE"}
            fontFamily={theme.displayFont}
            maxSize={150}
            style={{ color: theme.ink(slide.tone) }}
          />
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 5. countdown-bumper ─────────────────────────────────────────────────────
export const CountdownBumperLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const totalSec = slide.countdownSeconds ?? 300;
  const remaining = Math.max(0, totalSec - Math.floor(ch.sec));
  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const progress = clamp01(1 - remaining / totalSec);
  const ringR = 132;
  const circ = TAU * ringR;

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={20}>
            <div
              style={{
                font: `600 18px/1 ${theme.monoFont}`,
                letterSpacing: 7,
                color: theme.inkMuted(slide.tone),
                textTransform: "uppercase",
                marginBottom: 24,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        <div
          style={{
            position: "relative",
            width: 300,
            height: 300,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width={300} height={300} style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
            <circle
              cx={150}
              cy={150}
              r={ringR}
              fill="none"
              stroke={theme.cardBorder(slide.tone)}
              strokeWidth={4}
            />
            <circle
              cx={150}
              cy={150}
              r={ringR}
              fill="none"
              stroke={theme.accent(slide.tone)}
              strokeWidth={5}
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - Math.max(0.06, progress))}
              strokeLinecap="round"
            />
          </svg>
          <div
            style={{
              font: `700 84px/1 ${theme.monoFont}`,
              fontVariantNumeric: "tabular-nums",
              color: theme.ink(slide.tone),
            }}
          >
            {mins}:{secs}
          </div>
        </div>

        {slide.headline && (
          <MaskedLine delay={ch.beatStart("body")} duration={26} distance={24}>
            <div
              style={{
                font: `500 32px/1.2 ${theme.italicFont}`,
                color: theme.inkMuted(slide.tone),
                marginTop: 22,
              }}
            >
              {slide.headline}
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 6. editorial-statement ──────────────────────────────────────────────────
export const EditorialStatementLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const lines = slide.lines && slide.lines.length > 0 ? slide.lines : [slide.body ?? slide.headline ?? ""];
  const fullText = lines.join(" ");
  const fontSize = autoBodyFontSize(fullText, { min: 42, max: 64 });

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ padding: "0 20px" }}>
        {slide.emblem !== "none" && (
          <EmblemVault emblem={slide.emblem} color={accent} size={110} style={{ marginBottom: 10 }} />
        )}

        {slide.script && (
          <CalligraphyWrite
            text={slide.script}
            size={74}
            delay={ch.beatStart("kicker")}
            duration={44}
            variant={theme.scriptVariant(slide.tone)}
            style={{ marginBottom: 14 }}
          />
        )}

        {!slide.script && slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={20}>
            <div
              style={{
                font: `600 18px/1 ${theme.kickerFont}`,
                letterSpacing: 7,
                color: theme.inkMuted(slide.tone),
                textTransform: "uppercase",
                marginBottom: 22,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        <div style={{ maxWidth: 970 }}>
          {lines.map((line, idx) => (
            <MaskedLine
              key={idx}
              delay={ch.beatStart("hero", idx * 0.16)}
              duration={28}
              distance={ch.spec.distance}
            >
              <div
                style={{
                  font: `400 ${fontSize}px/1.2 ${theme.displayFont}`,
                  color: ink,
                  letterSpacing: -0.4,
                }}
              >
                <RichText
                  text={line}
                  accentMode={theme.accentMode(slide.tone)}
                  accentColor={accent}
                />
              </div>
            </MaskedLine>
          ))}
        </div>

        {slide.followUp && (
          <MaskedLine delay={ch.beatStart("detail")} duration={26} distance={24}>
            <div
              style={{
                font: `500 28px/1.35 ${theme.italicFont}`,
                color: theme.inkMuted(slide.tone),
                marginTop: 22,
              }}
            >
              {slide.followUp}
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 7. torn-paper-contrast ──────────────────────────────────────────────────
export const TornPaperContrastLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const box = useSafeBox();
  const cx = Math.round(ch.width * 0.5);
  const colW = Math.max(240, Math.round(box.width * 0.465));
  const beat = 72;
  const sweep = ch.springIn(beat, { damping: 18, stiffness: 75, mass: 1.0 });
  const seamX = interpolate(sweep, [0, 1], [ch.width + 80, cx]);
  const leftShift = interpolate(sweep, [0, 1], [Math.round(box.width * 0.25), 0]);
  const leftScale = interpolate(sweep, [0, 1], [1.2, 1]);
  const flareK = ch.holdOnly ? 0 : clamp01((ch.frame - (beat + 10)) / 36);
  const flareAlpha = flareK > 0 && flareK < 1 ? Math.sin(Math.PI * flareK) * 0.55 : 0;

  const isBaseDark = theme.isDark(slide.tone);
  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      {/* Left half */}
      <div
        style={{
          position: "absolute",
          left: box.left,
          width: colW,
          top: box.top,
          height: box.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          transform: `translateX(${leftShift}px) scale(${leftScale})`,
        }}
      >
        {slide.leftLabel && (
          <MaskedLine delay={6} duration={24} distance={24}>
            <div
              style={{
                font: `600 17px/1 ${theme.kickerFont}`,
                letterSpacing: 6,
                color: theme.inkMuted(slide.tone),
                textTransform: "uppercase",
                marginBottom: 14,
              }}
            >
              {slide.leftLabel}
            </div>
          </MaskedLine>
        )}
        <MaskedLine delay={12} duration={28} distance={70}>
          <AutoFitHeadline
            text={slide.leftTitle ?? "OPTIMISM"}
            fontFamily={theme.displayFont}
            maxWidth={446}
            maxSize={82}
            accentMode={theme.accentMode(slide.tone)}
            accentColor={theme.accent(slide.tone)}
            style={{ color: theme.ink(slide.tone) }}
          />
        </MaskedLine>
        {slide.leftScript && (
          <div style={{ marginTop: 18 }}>
            <CalligraphyWrite
              text={slide.leftScript}
              size={54}
              delay={24}
              duration={38}
              variant={isBaseDark ? "gold" : "ink"}
            />
          </div>
        )}
      </div>

      {/* Photographic multi-octave deckle sheet with scoped 180° motion blur */}
      <KineticBlur active={ch.frame > beat && ch.frame < beat + 28} shutterAngle={180} samples={6}>
        <TornPaperSheet id={`torn-${slide.id}`} seamX={seamX} seed={19} />
      </KineticBlur>

      {flareAlpha > 0.01 && (
        <OpticalGlow x={cx} y={Math.round(ch.height * 0.5)} radius={280} color="255, 224, 150" intensity={flareAlpha} />
      )}

      {/* Right half (always sits on the cream TornPaperSheet) */}
      <div
        style={{
          position: "absolute",
          left: cx + Math.round(box.width * 0.03),
          width: colW,
          top: box.top,
          height: box.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        {slide.rightLabel && (
          <MaskedLine delay={beat + 12} duration={24} distance={24}>
            <div
              style={{
                font: `600 17px/1 ${theme.kickerFont}`,
                letterSpacing: 6,
                color: "#a83816",
                textTransform: "uppercase",
                marginBottom: 14,
              }}
            >
              {slide.rightLabel}
            </div>
          </MaskedLine>
        )}
        <MaskedLine delay={beat + 18} duration={28} distance={70}>
          <AutoFitHeadline
            text={slide.rightTitle ?? "HOPE"}
            fontFamily={theme.displayFont}
            maxWidth={446}
            maxSize={92}
            accentMode="color"
            accentColor="#a83816"
            style={{ color: "#d9461a" }}
          />
        </MaskedLine>
        {slide.rightScript && (
          <div style={{ marginTop: 18 }}>
            <CalligraphyWrite
              text={slide.rightScript}
              size={54}
              delay={beat + 30}
              duration={42}
              variant="terracotta"
            />
          </div>
        )}
        {slide.rightBody && (
          <MaskedLine delay={beat + 48} duration={24} distance={20}>
            <div
              style={{
                font: `500 25px/1.3 ${theme.italicFont}`,
                color: "#6f210a",
                marginTop: 8,
              }}
            >
              <RichText text={slide.rightBody} accentMode="color" accentColor="#a83816" />
            </div>
          </MaskedLine>
        )}
      </div>
      {slide.showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </ThemeStage>
  );
};

// ─── 8. three-point-monolith ─────────────────────────────────────────────────
export const ThreePointMonolithLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const items = (slide.points ?? []).slice(0, 3);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={20}>
            <div
              style={{
                font: `600 17px/1 ${theme.monoFont}`,
                letterSpacing: 6,
                color: accent,
                textTransform: "uppercase",
                marginBottom: 28,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        <div style={{ display: "flex", gap: 22, width: 1004, justifyContent: "center" }}>
          {items.map((item, idx) => {
            const p = ch.stagger("hero", idx, 0.32, 0.85);
            const bar = ch.stagger("detail", idx, 0.32, 0.7);
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  padding: "34px 26px 32px",
                  borderRadius: 16,
                  background: theme.cardBg(slide.tone),
                  border: `1px solid ${theme.cardBorder(slide.tone)}`,
                  boxShadow: theme.isDark(slide.tone)
                    ? "0 24px 48px rgba(0,0,0,0.42)"
                    : "0 14px 30px rgba(60,35,10,0.10)",
                  textAlign: "left",
                  position: "relative",
                  overflow: "hidden",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 34}px)`,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    height: 3.5,
                    width: `${bar * 100}%`,
                    background: `linear-gradient(90deg, ${accent} 0%, rgba(255,255,255,0.2) 100%)`,
                  }}
                />
                <div
                  style={{
                    font: `600 17px/1 ${theme.monoFont}`,
                    color: accent,
                    letterSpacing: 3,
                    marginBottom: 14,
                  }}
                >
                  {item.num ?? `0${idx + 1}`}
                </div>
                <div style={{ marginBottom: 14 }}>
                  <AutoFitHeadline
                    text={item.title}
                    fontFamily={theme.displayFont}
                    maxWidth={264}
                    minSize={24}
                    maxSize={46}
                    accentMode={theme.accentMode(slide.tone)}
                    accentColor={accent}
                    style={{ color: ink }}
                  />
                </div>
                <div
                  style={{
                    font: `400 21px/1.44 ${theme.bodyFont}`,
                    color: theme.inkMuted(slide.tone),
                  }}
                >
                  <RichText text={item.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 9. four-point-grid ──────────────────────────────────────────────────────
export const FourPointGridLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const items = (slide.points ?? []).slice(0, 4);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={22} distance={18}>
            <div
              style={{
                font: `600 17px/1 ${theme.monoFont}`,
                letterSpacing: 6,
                color: accent,
                textTransform: "uppercase",
                marginBottom: 22,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 20,
            width: 996,
          }}
        >
          {items.map((item, idx) => {
            const p = ch.stagger("hero", idx, 0.22, 0.78);
            return (
              <div
                key={idx}
                style={{
                  padding: "24px 26px",
                  borderRadius: 14,
                  background: theme.cardBg(slide.tone),
                  border: `1px solid ${theme.cardBorder(slide.tone)}`,
                  textAlign: "left",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 24}px)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 8 }}>
                  <span style={{ font: `600 16px/1 ${theme.monoFont}`, color: accent }}>
                    {item.num ?? `0${idx + 1}`}
                  </span>
                  <span style={{ font: `400 30px/1.1 ${theme.displayFont}`, color: ink }}>
                    <RichText text={item.title} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
                  </span>
                </div>
                <div style={{ font: `400 20px/1.38 ${theme.bodyFont}`, color: theme.inkMuted(slide.tone) }}>
                  <RichText text={item.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 10. kinetic-big-stat ────────────────────────────────────────────────────
export const KineticBigStatLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const target = slide.statNumber ?? 2000;
  const count = Math.round(target * ch.beat("hero", 1.7));
  const suffixS = ch.beatSpring("detail");
  const barP = ch.beat("body", 1.1);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ alignItems: "flex-start", textAlign: "left", padding: "0 18px" }}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={22} distance={18}>
            <div
              style={{
                font: `600 16px/1 ${theme.monoFont}`,
                letterSpacing: 5,
                color: accent,
                textTransform: "uppercase",
                marginBottom: 14,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        {(() => {
          const formattedCount = count.toLocaleString("en-US");
          const totalChars = formattedCount.length + (slide.statSuffix?.length ?? 0);
          const numPx = totalChars <= 6 ? 176 : Math.max(76, Math.floor(960 / (totalChars * 0.62)));
          const sufPx = Math.round(numPx * 0.82);
          return (
            <div style={{ display: "flex", alignItems: "baseline", fontVariantNumeric: "tabular-nums", marginBottom: 16 }}>
              <span
                style={{
                  font: `800 ${numPx}px/0.92 ${theme.displayFont}`,
                  letterSpacing: totalChars <= 6 ? -5 : -2,
                  color: ink,
                }}
              >
                {formattedCount}
              </span>
              {slide.statSuffix && (
                <span
                  style={{
                    display: "inline-block",
                    transform: `scale(${suffixS})`,
                    transformOrigin: "left center",
                    marginLeft: 8,
                  }}
                >
                  <GoldFoilText onLight={!theme.isDark(slide.tone)} style={{ font: `800 ${sufPx}px/0.92 ${theme.displayFont}` }}>
                    {slide.statSuffix}
                  </GoldFoilText>
                </span>
              )}
            </div>
          );
        })()}

        <div
          style={{
            width: 970 * barP,
            height: 3,
            background: `linear-gradient(90deg, ${accent} 0%, transparent 100%)`,
            marginBottom: 24,
          }}
        />

        {slide.body && (
          <MaskedLine delay={ch.beatStart("body")} duration={28} distance={34}>
            <div style={{ font: `500 36px/1.32 ${theme.bodyFont}`, color: theme.inkMuted(slide.tone), maxWidth: 940 }}>
              <RichText text={slide.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 11. timeline-promise-bridge ─────────────────────────────────────────────
export const TimelinePromiseBridgeLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const leftP = ch.beat("hero", 0.9);
  const arcP = ch.beat("body", 1.3);
  const rightP = ch.beat("secondary", 0.9);
  const bridgeNum = Math.round((slide.bridgeNumber ?? 400) * easeOutCubic(arcP));
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const cx = Math.round(ch.width * 0.5);
  const cy = Math.round(ch.height * 0.485);
  const arcHalf = Math.round(Math.min(180, ch.width * 0.1));

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <svg width={ch.width} height={ch.height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <DrawPath d={`M ${cx - arcHalf} ${cy} Q ${cx} ${cy - 112} ${cx + arcHalf} ${cy}`} progress={arcP} stroke={accent} strokeWidth={2.5} spark />
        <circle cx={cx - arcHalf} cy={cy} r={5} fill={accent} opacity={leftP} />
        <circle cx={cx + arcHalf} cy={cy} r={5} fill={accent} opacity={rightP} />
      </svg>

      <SafeBox showGuides={slide.showGuides} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ width: 340, opacity: leftP, transform: `translateY(${(1 - leftP) * 24}px)`, textAlign: "center" }}>
          {slide.leftScript && (
            <CalligraphyWrite text={slide.leftScript} size={54} delay={ch.beatStart("kicker")} duration={34} variant={theme.scriptVariant(slide.tone)} />
          )}
          <div style={{ font: `400 44px/1.1 ${theme.displayFont}`, color: ink, marginTop: 8 }}>
            {slide.leftTitle ?? "Malachi 4:5–6"}
          </div>
          {slide.leftBody && (
            <div style={{ font: `500 23px/1.35 ${theme.italicFont}`, color: theme.inkMuted(slide.tone), marginTop: 10 }}>
              {slide.leftBody}
            </div>
          )}
        </div>

        <div style={{ width: 260, textAlign: "center", marginTop: 58, opacity: clamp01(arcP * 2) }}>
          <div style={{ font: `600 56px/1 ${theme.kickerFont}`, fontVariantNumeric: "tabular-nums" }}>
            <GoldFoilText onLight={!theme.isDark(slide.tone)}>{bridgeNum}</GoldFoilText>
          </div>
          <div
            style={{
              font: `600 15px/1.3 ${theme.monoFont}`,
              letterSpacing: 4,
              color: theme.inkMuted(slide.tone),
              textTransform: "uppercase",
              marginTop: 8,
            }}
          >
            {slide.bridgeLabel ?? "Silent Years"}
          </div>
        </div>

        <div style={{ width: 340, opacity: rightP, transform: `translateY(${(1 - rightP) * 24}px)`, textAlign: "center" }}>
          {slide.rightScript && (
            <CalligraphyWrite text={slide.rightScript} size={54} delay={ch.beatStart("secondary")} duration={34} variant={theme.scriptVariant(slide.tone)} />
          )}
          <div style={{ font: `400 44px/1.1 ${theme.displayFont}`, color: ink, marginTop: 8 }}>
            {slide.rightTitle ?? "Luke 1:16–17"}
          </div>
          {slide.rightBody && (
            <div style={{ font: `500 23px/1.35 ${theme.italicFont}`, color: theme.inkMuted(slide.tone), marginTop: 10 }}>
              {slide.rightBody}
            </div>
          )}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};
