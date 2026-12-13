import React from "react";
import { Img, Loop, OffthreadVideo, staticFile } from "remotion";
import { AutoFitHeadline, RichText, autoBodyFontSize } from "../core/AutoFitText";
import { MeasuredScriptureBlock } from "../core/TypeSystem";
import { QrCodeSvg, requireQrUrl, resolveQrUrl } from "../core/QrCodeSvg";
import { useChoreography } from "../core/choreography";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
} from "../core/Materials";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { ParticleWings } from "../core/WebGLStage";
import { TAU, clamp01, easeOutCubic } from "../core/constants";
import { ThemeStage } from "../themes";
import { LayoutProps } from "./TitleAndTeachingLayouts";

// ─── 12. scripture-phrase-spotlight ──────────────────────────────────────────
export const ScripturePhraseSpotlightLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const body = slide.body ?? "";
  // Split into natural reading phrases on punctuation without altering verbatim ESV
  const phrases = body.match(/[^,;:.!?]+[,;:.!?]*["”’]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [body];
  const fontSize = autoBodyFontSize(body, { min: 32, max: 46 });
  const ruleP = ch.beat("kicker", 1.1);

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ padding: "0 24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 26, opacity: ch.beatCubic("kicker", 0.7) }}>
          <div style={{ width: 72 * ruleP, height: 1.5, background: accent }} />
          <span
            style={{
              font: `600 19px/1 ${theme.kickerFont}`,
              letterSpacing: 7,
              color: theme.inkMuted(slide.tone),
              textTransform: "uppercase",
            }}
          >
            {slide.kicker ?? "Scripture · ESV"}
          </span>
          <div style={{ width: 72 * ruleP, height: 1.5, background: accent }} />
        </div>

        <div
          style={{
            font: `500 ${fontSize}px/1.38 ${theme.bodyFont}`,
            color: ink,
            maxWidth: 970,
            textAlign: "center",
          }}
        >
          {phrases.map((phrase, idx) => {
            const p = ch.stagger("hero", idx, 0.34, 0.72);
            const isClimax = idx === phrases.length - 1;
            return (
              <span
                key={idx}
                style={{
                  opacity: 0.34 + 0.66 * p,
                  color: isClimax && p > 0.35 ? accent : ink,
                  fontWeight: isClimax ? 600 : 500,
                }}
              >
                <RichText text={phrase} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />{" "}
              </span>
            );
          })}
        </div>

        {slide.reference && (
          <MaskedLine delay={ch.beatStart("secondary")} duration={26} distance={22}>
            <div
              style={{
                marginTop: 30,
                font: `600 24px/1 ${theme.kickerFont}`,
                letterSpacing: 6,
                color: accent,
                textTransform: "uppercase",
              }}
            >
              {slide.reference}
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 13. illuminated-manuscript ──────────────────────────────────────────────
export const IlluminatedManuscriptLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const box = useSafeBox();
  const borderP = ch.beat("wake", 1.4);
  const capP = ch.beat("hero", 1.0);
  const body = (slide.body ?? "In the beginning was the Word.").trim();
  const initial = body.charAt(0).toUpperCase();
  const rest = body.slice(1);
  const fontSize = autoBodyFontSize(rest, { min: 30, max: 38, baseWidth: Math.max(620, box.width - 216) });
  const lx = Math.max(16, box.left - 21);
  const rx = Math.min(ch.width - 16, box.rightX + 21);
  const ty = Math.max(12, box.top - 8);
  const by = Math.min(ch.height - 12, box.bottomY + 8);

  return (
    <ThemeStage themeId="illuminated-codex" tone="light">
      <svg width={ch.width} height={ch.height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <DrawPath d={`M ${lx} ${ty + 50} L ${lx} ${ty} L ${lx + 70} ${ty}`} progress={borderP} stroke="#b38232" strokeWidth={2} />
        <DrawPath d={`M ${rx} ${ty + 50} L ${rx} ${ty} L ${rx - 70} ${ty}`} progress={borderP} stroke="#b38232" strokeWidth={2} />
        <DrawPath d={`M ${lx} ${by - 50} L ${lx} ${by} L ${lx + 70} ${by}`} progress={borderP} stroke="#b38232" strokeWidth={2} />
        <DrawPath d={`M ${rx} ${by - 50} L ${rx} ${by} L ${rx - 70} ${by}`} progress={borderP} stroke="#b38232" strokeWidth={2} />
      </svg>

      <SafeBox showGuides={slide.showGuides} style={{ alignItems: "flex-start", textAlign: "left", padding: "0 26px" }}>
        {slide.reference && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={20}>
            <div style={{ font: `600 18px/1 ${theme.kickerFont}`, letterSpacing: 7, color: "#9a661e", marginBottom: 24, textTransform: "uppercase" }}>
              {slide.reference}
            </div>
          </MaskedLine>
        )}

        <div style={{ display: "flex", alignItems: "flex-start", gap: 26, width: "100%" }}>
          <div
            style={{
              width: 118,
              height: 134,
              flexShrink: 0,
              border: "2px solid rgba(179,130,50,0.72)",
              background: "linear-gradient(145deg, #2d1f14 0%, #1a120b 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 14px 32px rgba(56,36,12,0.24)",
              opacity: capP,
              transform: `scale(${0.92 + 0.08 * capP})`,
              marginTop: 6,
            }}
          >
            <GoldFoilText style={{ font: `700 94px/1 ${theme.kickerFont}` }}>{initial}</GoldFoilText>
          </div>

          <div
            style={{
              flex: 1,
              font: `500 ${fontSize}px/1.44 ${theme.bodyFont}`,
              color: "#2c2015",
              opacity: 0.25 + 0.75 * ch.beatCubic("body", 1.1),
            }}
          >
            <RichText text={rest} accentMode="italic" accentColor="#8c2e0c" />
          </div>
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 14. split-reference-compare ─────────────────────────────────────────────
export const SplitReferenceCompareLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const leftP = ch.beat("hero", 0.9);
  const divP = ch.beat("body", 0.9);
  const rightP = ch.beat("secondary", 0.9);
  const colSz = Math.min(
    autoBodyFontSize(slide.leftBody ?? "", { min: 20, max: 32, baseWidth: 460 }),
    autoBodyFontSize(slide.rightBody ?? "", { min: 20, max: 32, baseWidth: 460 })
  );

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ flexDirection: "row", alignItems: "stretch", justifyContent: "space-between", gap: 36, padding: "28px 16px" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "left", opacity: leftP, transform: `translateY(${(1 - leftP) * 24}px)` }}>
          <div style={{ font: `600 17px/1 ${theme.kickerFont}`, letterSpacing: 6, color: accent, marginBottom: 14, textTransform: "uppercase" }}>
            {slide.leftTitle ?? "Old Covenant"}
          </div>
          <div style={{ font: `500 ${colSz}px/1.38 ${theme.bodyFont}`, color: ink }}>
            <RichText text={slide.leftBody ?? ""} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
          </div>
        </div>

        <div style={{ width: 2, background: accent, opacity: 0.45, transform: `scaleY(${divP})`, transformOrigin: "top center" }} />

        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "left", opacity: rightP, transform: `translateY(${(1 - rightP) * 24}px)` }}>
          <div style={{ font: `600 17px/1 ${theme.kickerFont}`, letterSpacing: 6, color: accent, marginBottom: 14, textTransform: "uppercase" }}>
            {slide.rightTitle ?? "New Covenant"}
          </div>
          <div style={{ font: `500 ${colSz}px/1.38 ${theme.bodyFont}`, color: ink }}>
            <RichText text={slide.rightBody ?? ""} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
          </div>
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 15. single-verse-anchor ─────────────────────────────────────────────────
export const SingleVerseAnchorLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const verseText = slide.body ?? slide.headline ?? "";

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ padding: "0 20px", transform: `scale(${ch.holdBreath})` }}>
        <MaskedLine delay={ch.beatStart("hero")} duration={34} distance={64}>
          <MeasuredScriptureBlock
            text={verseText}
            fontFamily={theme.displayFont}
            lineHeight={1.18}
            minSize={28}
            maxSize={66}
            quotes
            align="center"
            accentMode={theme.accentMode(slide.tone)}
            accentColor={accent}
            color={ink}
          />
        </MaskedLine>

        {slide.reference && (
          <MaskedLine delay={ch.beatStart("detail")} duration={26} distance={22}>
            <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 48 * ch.beat("detail", 0.9), height: 1.5, background: accent }} />
              <span style={{ font: `600 22px/1 ${theme.kickerFont}`, letterSpacing: 7, color: accent, textTransform: "uppercase" }}>
                {slide.reference}
              </span>
              <div style={{ width: 48 * ch.beat("detail", 0.9), height: 1.5, background: accent }} />
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 16. woodcut-botanical-quote ─────────────────────────────────────────────
export const WoodcutBotanicalQuoteLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const lines = slide.lines && slide.lines.length > 0 ? slide.lines : [slide.body ?? ""];
  const ruleP = ch.beat("detail", 1.1);
  const quoteSz = autoBodyFontSize(lines.join(" "), { min: 28, max: 60, baseWidth: 940 });

  return (
    <ThemeStage themeId={slide.theme ?? "botanical-woodcut"} tone={slide.theme ? slide.tone : "light"}>
      <SafeBox showGuides={slide.showGuides} style={{ padding: "0 36px" }}>
        {slide.script && (
          <CalligraphyWrite text={slide.script} size={76} delay={ch.beatStart("kicker")} duration={46} variant="terracotta" style={{ marginBottom: 14 }} />
        )}
        {lines.map((line, i) => (
          <MaskedLine key={i} delay={ch.beatStart("hero", i * 0.18)} duration={30} distance={54}>
            <div style={{ font: `400 ${quoteSz}px/1.18 ${theme.displayFont}`, color: i === lines.length - 1 && lines.length > 1 ? "#b83a14" : "#2a2018" }}>
              <RichText text={line} accentMode="color" accentColor="#b83a14" />
            </div>
          </MaskedLine>
        ))}
        {(slide.reference || slide.author) && (
          <div style={{ marginTop: 30, display: "flex", alignItems: "center", gap: 16, opacity: ch.beatCubic("detail", 0.8) }}>
            <div style={{ width: 88 * ruleP, height: 1.5, background: "#9b7a52" }} />
            <span style={{ font: `600 18px/1 ${theme.kickerFont}`, letterSpacing: 6, color: "#5f4934", textTransform: "uppercase" }}>
              {slide.reference ?? slide.author}
            </span>
            <div style={{ width: 88 * ruleP, height: 1.5, background: "#9b7a52" }} />
          </div>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 17. glass-aurora-pull-quote ─────────────────────────────────────────────
export const GlassAuroraPullQuoteLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const cardP = ch.beat("wake", 1.1);
  const sheenX = -40 + (0.5 - 0.5 * Math.cos(TAU * ch.t)) * 220;
  const lines = slide.lines && slide.lines.length > 0 ? slide.lines : [slide.body ?? ""];
  const quoteSz = autoBodyFontSize(lines.join(" "), { min: 26, max: 48, baseWidth: 840 });

  return (
    <ThemeStage themeId={slide.theme ?? "glass-aurora"} tone={slide.theme ? slide.tone : "dark"}>
      <SafeBox showGuides={slide.showGuides}>
        <div
          style={{
            position: "relative",
            width: 980,
            padding: "46px 60px",
            borderRadius: 24,
            background: "linear-gradient(135deg, rgba(255,255,255,0.11) 0%, rgba(16,24,38,0.52) 100%)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1px solid rgba(250,226,174,0.28)",
            boxShadow: "0 30px 70px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.22)",
            overflow: "hidden",
            opacity: cardP,
            transform: `translateY(${(1 - cardP) * 28}px) scale(${0.97 + 0.03 * cardP})`,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(115deg, transparent ${sheenX - 18}%, rgba(255,244,218,0.08) ${sheenX}%, transparent ${sheenX + 18}%)`,
              pointerEvents: "none",
            }}
          />
          <div style={{ position: "absolute", left: 32, top: -12, font: `600 165px/1 ${theme.bodyFont}`, color: "rgba(246,214,148,0.14)" }}>
            “
          </div>
          {lines.map((line, i) => (
            <MaskedLine key={i} delay={ch.beatStart("hero", i * 0.22)} duration={30} distance={40}>
              <div style={{ font: `500 ${quoteSz}px/1.28 ${theme.italicFont}`, color: i === 0 ? "#fcfaf5" : "rgba(246,240,228,0.88)", marginTop: i ? 4 : 0 }}>
                <RichText text={line} accentMode="foil" />
              </div>
            </MaskedLine>
          ))}
          {(slide.author || slide.reference) && (
            <MaskedLine delay={ch.beatStart("detail")} duration={24} distance={18}>
              <div style={{ marginTop: 30, display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
                <div style={{ width: 44, height: 1, background: "rgba(242,206,134,0.65)" }} />
                <span style={{ font: `600 20px/1 ${theme.kickerFont}`, letterSpacing: 7, color: "#f2ce86", textTransform: "uppercase" }}>
                  {slide.author ?? slide.reference}
                </span>
                <div style={{ width: 44, height: 1, background: "rgba(242,206,134,0.65)" }} />
              </div>
            </MaskedLine>
          )}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 18. documentary-photo-story ─────────────────────────────────────────────
export const DocumentaryPhotoStoryLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const imgP = ch.beat("wake", 1.1);
  const frameP = ch.beat("hero", 1.2);
  const kenBurns = 1.04 + 0.05 * (0.5 - 0.5 * Math.cos(TAU * ch.t));
  const src = slide.mediaSrc ?? "media/hand-light.jpg";

  return (
    <ThemeStage themeId="editorial-swiss" tone="dark">
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 65% 75% at 28% 50%, rgba(231, 190, 106, 0.11) 0%, rgba(18, 22, 29, 0.04) 55%, transparent 100%)",
          pointerEvents: "none",
        }}
      />
      <SafeBox showGuides={slide.showGuides} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 44, textAlign: "left" }}>
        <div style={{ position: "relative", width: 424, height: 456, flexShrink: 0, opacity: imgP, transform: `translateX(${(1 - imgP) * -28}px)` }}>
          <div style={{ width: "100%", height: "100%", borderRadius: 12, overflow: "hidden", boxShadow: "0 28px 60px rgba(0,0,0,0.62)", border: "1px solid rgba(242,206,134,0.25)" }}>
            <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${kenBurns})` }} />
          </div>
          <svg width={448} height={480} style={{ position: "absolute", left: -12, top: -12, pointerEvents: "none" }}>
            <DrawPath d="M 0 42 L 0 0 L 42 0" progress={frameP} stroke="#e7be6a" strokeWidth={2.2} />
            <DrawPath d="M 448 438 L 448 480 L 406 480" progress={frameP} stroke="#e7be6a" strokeWidth={2.2} />
          </svg>
        </div>

        <div style={{ flex: 1 }}>
          {slide.kicker && (
            <MaskedLine delay={ch.beatStart("kicker")} duration={22} distance={20}>
              <div style={{ font: `600 16px/1 ${theme.monoFont}`, letterSpacing: 5, color: "#e6b863", textTransform: "uppercase", marginBottom: 18 }}>
                {slide.kicker}
              </div>
            </MaskedLine>
          )}
          <MaskedLine delay={ch.beatStart("hero")} duration={30} distance={46}>
            <div style={{ font: `400 ${autoBodyFontSize(slide.headline ?? slide.body ?? "", { min: 24, max: 46, baseWidth: 550 })}px/1.2 ${theme.displayFont}`, color: "#faf5ec", marginBottom: 18 }}>
              <RichText text={slide.headline ?? slide.body ?? ""} accentMode="foil" />
            </div>
          </MaskedLine>
          {slide.followUp && (
            <MaskedLine delay={ch.beatStart("detail")} duration={26} distance={24}>
              <div style={{ font: `500 24px/1.45 ${theme.italicFont}`, color: "rgba(240,228,208,0.78)" }}>
                <RichText text={slide.followUp} accentMode="foil" />
              </div>
            </MaskedLine>
          )}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 19. candlelight-reflection ──────────────────────────────────────────────
export const CandlelightReflectionLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion ?? "reverent");
  const bodySz = autoBodyFontSize(`${slide.body ?? ""} ${slide.followUp ?? ""}`, { min: 28, max: 52, baseWidth: 920 });

  return (
    <ThemeStage themeId="editorial-swiss" tone="dark">
      <Loop durationInFrames={Math.max(ch.durationInFrames, 300)}>
        <OffthreadVideo
          src={staticFile("media/pexels-flame.mp4")}
          muted
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.34,
            filter: "blur(6px) contrast(1.15)",
            WebkitMaskImage: "radial-gradient(ellipse 42% 66% at 50% 50%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.92) 100%)",
            maskImage: "radial-gradient(ellipse 42% 66% at 50% 50%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.92) 100%)",
          }}
        />
      </Loop>
      <OpticalGlow x={950} y={370} radius={580} color="245, 162, 68" intensity={0.28} />
      <ParticleWings count={150} color="255, 206, 128" wingsOnly={false} maxRadius={8} opacity={0.54} seed={14} />

      <SafeBox showGuides={slide.showGuides} style={{ transform: `scale(${ch.holdBreath})` }}>
        <MaskedLine delay={ch.beatStart("kicker")} duration={26} distance={20}>
          <div style={{ font: `600 18px/1 ${theme.kickerFont}`, letterSpacing: 9, color: "#e8be76", marginBottom: 26, textTransform: "uppercase" }}>
            {slide.kicker ?? "Pause & Reflect"}
          </div>
        </MaskedLine>
        {slide.body && (
          <MaskedLine delay={ch.beatStart("hero")} duration={34} distance={46}>
            <div style={{ font: `500 ${bodySz}px/1.28 ${theme.bodyFont}`, color: "#fbf6ee", maxWidth: 940 }}>
              <RichText text={slide.body} accentMode="foil" />
            </div>
          </MaskedLine>
        )}
        <div
          style={{
            width: 120 * ch.beat("detail", 1.1),
            height: 1.5,
            background: "linear-gradient(90deg, transparent, #e8be76, transparent)",
            margin: "24px 0",
          }}
        />
        {slide.followUp && (
          <MaskedLine delay={ch.beatStart("secondary")} duration={34} distance={38}>
            <div style={{ font: `500 ${Math.min(50, bodySz)}px/1.25 ${theme.italicFont}` }}>
              <GoldFoilText>{slide.followUp.replace(/\*/g, "")}</GoldFoilText>
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 20. animated-map-journey ────────────────────────────────────────────────
export const AnimatedMapJourneyLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const stops =
    slide.mapStops && slide.mapStops.length >= 2
      ? slide.mapStops
      : [
          { label: "Nazareth", sublabel: "Galilee", x: 0.14, y: 0.28 },
          { label: "Samaria", sublabel: "Hill Country", x: 0.48, y: 0.54 },
          { label: "Bethlehem", sublabel: "City of David", x: 0.86, y: 0.36 },
        ];
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const mapW = 940;
  const mapH = 340;
  const pts = stops.map((s) => ({ ...s, px: 50 + s.x * (mapW - 100), py: 44 + s.y * (mapH - 88) }));

  // Build smooth quadratic Bezier route connecting all stops
  let d = `M ${pts[0].px} ${pts[0].py}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = (prev.px + curr.px) / 2;
    const cy = Math.min(prev.py, curr.py) - 44;
    d += ` Q ${cx} ${cy} ${curr.px} ${curr.py}`;
  }
  const routeP = ch.beat("hero", 1.7);

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={18}>
            <div style={{ font: `600 18px/1 ${theme.monoFont}`, letterSpacing: 6, color: accent, textTransform: "uppercase", marginBottom: 10 }}>
              {slide.kicker}
            </div>
          </MaskedLine>
        )}
        {slide.headline && (
          <MaskedLine delay={ch.beatStart("hero")} duration={28} distance={42}>
            <div style={{ font: `400 48px/1.1 ${theme.displayFont}`, color: ink, marginBottom: 18 }}>
              <RichText text={slide.headline} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
        )}

        <div
          style={{
            position: "relative",
            width: mapW,
            height: mapH,
            borderRadius: 16,
            background: theme.cardBg(slide.tone),
            border: `1px solid ${theme.cardBorder(slide.tone)}`,
          }}
        >
          <svg width={mapW} height={mapH} style={{ position: "absolute", inset: 0 }}>
            {/* Subtle cartographic contour arcs */}
            <path d="M 40 260 Q 320 200 620 270 T 900 220" fill="none" stroke={accent} strokeWidth={1} opacity={0.18} />
            <path d="M 60 110 Q 410 170 880 90" fill="none" stroke={accent} strokeWidth={1} opacity={0.14} />
            {/* Animated travelling journey path */}
            <DrawPath d={d} progress={routeP} stroke={accent} strokeWidth={3.2} spark />

            {pts.map((pt, idx) => {
              const stopP = easeOutCubic(clamp01((routeP - idx / Math.max(1, pts.length - 0.5)) * 3.2));
              const pulse = 1 + 0.25 * Math.sin(TAU * ch.t * 2 + idx);
              return (
                <g key={idx} transform={`translate(${pt.px} ${pt.py})`} opacity={stopP}>
                  <circle r={14 * pulse} fill={accent} opacity={0.22} />
                  <circle r={6.5} fill={accent} />
                  <circle r={2.5} fill={ink} />
                </g>
              );
            })}
          </svg>

          {pts.map((pt, idx) => {
            const stopP = easeOutCubic(clamp01((routeP - idx / Math.max(1, pts.length - 0.5)) * 3.2));
            return (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  left: pt.px - 110,
                  top: pt.py + 18,
                  width: 220,
                  textAlign: "center",
                  opacity: stopP,
                  transform: `translateY(${(1 - stopP) * 12}px)`,
                }}
              >
                <div style={{ font: `600 24px/1.1 ${theme.displayFont}`, color: ink }}>{pt.label}</div>
                {pt.sublabel && (
                  <div style={{ font: `500 17px/1.3 ${theme.italicFont}`, color: theme.inkMuted(slide.tone), marginTop: 3 }}>
                    {pt.sublabel}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 21. broadcast-qr-response ───────────────────────────────────────────────
export const BroadcastQRResponseLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const qrPop = ch.beatSpring("hero");
  const bracketP = ch.beat("detail", 1.1);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const dynamicUrl = resolveQrUrl({
    qrUrl: slide.qrUrl,
    qrSrc: slide.qrSrc,
    ctaAction: slide.ctaAction,
  });
  const hasExplicitLocalQrImg = Boolean(slide.qrSrc && !/^https?:\/\//i.test(slide.qrSrc));

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 46, textAlign: "left" }}>
        <div style={{ flex: 1 }}>
          {slide.ctaBadge && (
            <MaskedLine delay={ch.beatStart("kicker")} duration={22} distance={18}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 16px",
                  borderRadius: 999,
                  background: "rgba(242,206,134,0.14)",
                  border: `1px solid ${theme.cardBorder(slide.tone)}`,
                  marginBottom: 22,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: accent }} />
                <span style={{ font: `600 14px/1 ${theme.monoFont}`, letterSpacing: 3, color: accent }}>
                  {slide.ctaBadge}
                </span>
              </div>
            </MaskedLine>
          )}
          <MaskedLine delay={ch.beatStart("hero")} duration={28} distance={50}>
            <div style={{ font: `800 60px/1.08 ${theme.displayFont}`, color: ink, letterSpacing: -1.2, marginBottom: 18 }}>
              <RichText text={slide.headline ?? "Share Your *Story*"} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
          {slide.body && (
            <MaskedLine delay={ch.beatStart("body")} duration={26} distance={28}>
              <div style={{ font: `400 25px/1.44 ${theme.bodyFont}`, color: theme.inkMuted(slide.tone), marginBottom: 24 }}>
                <RichText text={slide.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
              </div>
            </MaskedLine>
          )}
          {(slide.ctaAction || dynamicUrl) && (
            <MaskedLine delay={ch.beatStart("detail")} duration={22} distance={18}>
              <div style={{ font: `600 19px/1 ${theme.monoFont}`, color: accent, letterSpacing: 1.5 }}>
                {slide.ctaAction ?? dynamicUrl}
              </div>
            </MaskedLine>
          )}
        </div>

        <div style={{ position: "relative", width: 340, height: 340, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.86 + 0.14 * qrPop})`, opacity: ch.beatCubic("hero", 0.7) }}>
          <OpticalGlow x={170} y={170} radius={205} color="244, 206, 130" intensity={0.32} />
          <div style={{ position: "relative", width: 296, height: 296, borderRadius: 22, background: "#f8f6f0", padding: 14, boxSizing: "border-box", boxShadow: "0 24px 56px rgba(0,0,0,0.48)", overflow: "hidden" }}>
            {hasExplicitLocalQrImg && !slide.qrUrl ? (
              <Img src={staticFile(slide.qrSrc!)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            ) : (
              <QrCodeSvg value={dynamicUrl ?? requireQrUrl({ qrUrl: slide.qrUrl, qrSrc: slide.qrSrc, ctaAction: slide.ctaAction })} size={268} />
            )}
          </div>
          <svg width={340} height={340} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <DrawPath d="M 4 46 L 4 4 L 46 4" progress={bracketP} stroke={accent} strokeWidth={3.5} />
            <DrawPath d="M 294 4 L 336 4 L 336 46" progress={bracketP} stroke={accent} strokeWidth={3.5} />
            <DrawPath d="M 4 294 L 4 336 L 46 336" progress={bracketP} stroke={accent} strokeWidth={3.5} />
            <DrawPath d="M 294 336 L 336 336 L 336 294" progress={bracketP} stroke={accent} strokeWidth={3.5} />
          </svg>
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 22. announcement-split ──────────────────────────────────────────────────
export const AnnouncementSplitLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 40, textAlign: "left" }}>
        <div style={{ width: 320, padding: "36px 24px", borderRadius: 18, background: theme.cardBg(slide.tone), border: `1px solid ${theme.cardBorder(slide.tone)}`, textAlign: "center", opacity: ch.beat("hero", 0.9), boxSizing: "border-box" }}>
          <div style={{ font: `600 17px/1 ${theme.monoFont}`, letterSpacing: 5, color: accent, marginBottom: 14, textTransform: "uppercase" }}>
            {slide.leftLabel ?? "SAVE THE DATE"}
          </div>
          <AutoFitHeadline
            text={slide.leftTitle ?? "DEC 24"}
            fontFamily={theme.displayFont}
            fontWeight={700}
            maxWidth={270}
            minSize={28}
            maxSize={58}
            accentMode={theme.accentMode(slide.tone)}
            accentColor={accent}
            style={{ color: ink, margin: "0 auto" }}
          />
          {slide.leftBody && (
            <div style={{ font: `500 22px/1.35 ${theme.bodyFont}`, color: theme.inkMuted(slide.tone), marginTop: 12 }}>
              <RichText text={slide.leftBody} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          )}
        </div>

        <div style={{ flex: 1 }}>
          {slide.kicker && (
            <MaskedLine delay={ch.beatStart("kicker")} duration={22} distance={18}>
              <div style={{ font: `600 17px/1 ${theme.monoFont}`, letterSpacing: 5, color: accent, textTransform: "uppercase", marginBottom: 14 }}>
                {slide.kicker}
              </div>
            </MaskedLine>
          )}
          <MaskedLine delay={ch.beatStart("hero")} duration={28} distance={46}>
            <div style={{ font: `400 ${autoBodyFontSize(slide.headline ?? "Christmas Eve Candlelight", { min: 34, max: 56, baseWidth: 640 })}px/1.12 ${theme.displayFont}`, color: ink, marginBottom: 16 }}>
              <RichText text={slide.headline ?? "Christmas Eve Candlelight"} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
          {slide.body && (
            <MaskedLine delay={ch.beatStart("body")} duration={26} distance={24}>
              <div style={{ font: `400 25px/1.44 ${theme.bodyFont}`, color: theme.inkMuted(slide.tone) }}>
                <RichText text={slide.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
              </div>
            </MaskedLine>
          )}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 23. sermon-notes-summary ────────────────────────────────────────────────
export const SermonNotesSummaryLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const points = slide.points ?? [];
  const compact = points.length >= 5;

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ alignItems: "flex-start", textAlign: "left", padding: "0 24px" }}>
        {slide.kicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={22} distance={18}>
            <div style={{ font: `600 17px/1 ${theme.monoFont}`, letterSpacing: 6, color: accent, textTransform: "uppercase", marginBottom: 10 }}>
              {slide.kicker}
            </div>
          </MaskedLine>
        )}
        {slide.headline && (
          <MaskedLine delay={ch.beatStart("hero")} duration={26} distance={40}>
            <div style={{ font: `400 ${compact ? 38 : 46}px/1.12 ${theme.displayFont}`, color: ink, marginBottom: compact ? 16 : 24 }}>
              <RichText text={slide.headline} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: compact ? 12 : 18, width: "100%" }}>
          {points.map((pt, i) => {
            const p = ch.stagger("body", i, 0.2, 0.72);
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 18,
                  paddingBottom: compact ? 10 : 14,
                  borderBottom: `1px solid ${theme.cardBorder(slide.tone)}`,
                  opacity: p,
                  transform: `translateX(${(1 - p) * -22}px)`,
                }}
              >
                <span style={{ font: `600 19px/1 ${theme.monoFont}`, color: accent, flexShrink: 0 }}>
                  {pt.num ?? `0${i + 1}`}
                </span>
                <span style={{ font: `600 ${compact ? 23 : 27}px/1.25 ${theme.displayFont}`, color: ink }}>
                  <RichText text={pt.title} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />:
                </span>
                <span style={{ font: `400 ${compact ? 20 : 24}px/1.35 ${theme.bodyFont}`, color: theme.inkMuted(slide.tone), flex: 1 }}>
                  <RichText text={pt.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
                </span>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </ThemeStage>
  );
};

// ─── 24. blank-ambient-plate ─────────────────────────────────────────────────
export const BlankAmbientPlateLayout: React.FC<LayoutProps> = ({ slide, theme }) => (
  <ThemeStage themeId={theme.id} tone={slide.tone} plateVideo={slide.mediaSrc}>
    {slide.showGuides && <SafeBox showGuides>{null}</SafeBox>}
  </ThemeStage>
);
