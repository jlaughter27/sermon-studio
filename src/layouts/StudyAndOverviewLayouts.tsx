import React from "react";
import { AutoFitHeadline, autoBodyFontSize, RichText } from "../core/AutoFitText";
import { GoldFoilText, MaskedLine } from "../core/Materials";
import { SafeBox } from "../core/SafeBox";
import { useChoreography } from "../core/choreography";
import { FOUNDRY_FONTS } from "../library/tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../library/primitives/WordMotion";
import { ThemeStage } from "../themes";
import { LayoutProps } from "./TitleAndTeachingLayouts";

/**
 * Biblical Original-Language Word Study Layout (Greek & Hebrew).
 * Enforces HarfBuzz NFC normalization, RTL `<bdi dir="rtl" lang="he">`,
 * `unicodeBidi: "isolate"`, full OpenType `kern/ccmp/mark/mkmk`, and
 * `fontSynthesis: "none"` so polytonic Greek accents and Hebrew nikud NEVER detach!
 */
export const GreekHebrewWordStudyLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const lang = slide.originalLanguage ?? "greek";
  const isHebrew = lang === "hebrew";
  const rawOriginal = (slide.originalWord ?? (isHebrew ? "שָׁלוֹם" : "μεταμορφόω")).normalize("NFC");
  const isDark = theme.isDark(slide.tone);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const ruleP = ch.beat("detail", 1.0);
  const meaningText = slide.rootMeaning ?? slide.body ?? "";
  const hasRefs = Boolean(slide.crossRefs && slide.crossRefs.length > 0);
  const meaningSize = autoBodyFontSize(meaningText, {
    min: 22,
    max: hasRefs ? 32 : 36,
    baseWidth: 920,
  });
  // Scale down multi-word Greek/Hebrew phrases cleanly so they never exceed SafeBox width
  const wordSize = Math.min(
    isHebrew ? 112 : 94,
    Math.max(52, Math.floor(920 / Math.max(6, rawOriginal.length * 0.72)))
  );

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides} style={{ padding: "0 20px" }}>
        <KerningSettle delay={ch.beatStart("kicker")} duration={24} fromEm={0.26} toEm={0.18}>
          <div
            style={{
              font: `500 16px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: accent,
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            {slide.kicker ?? `${isHebrew ? "HEBREW" : "GREEK"} WORD STUDY${slide.reference ? ` · ${slide.reference}` : ""}`}
          </div>
        </KerningSettle>

        {/* Original Polytonic Greek or RTL Hebrew with Nikud */}
        <BaselineGlide delay={ch.beatStart("hero")} duration={28} style={{ paddingBottom: "0.24em", marginBottom: "-0.10em" }}>
          <bdi
            dir={isHebrew ? "rtl" : "ltr"}
            lang={isHebrew ? "he" : "el"}
            style={{
              display: "inline-block",
              fontFamily: isHebrew ? FOUNDRY_FONTS.HEBREW : FOUNDRY_FONTS.GREEK,
              fontSize: wordSize,
              fontWeight: 400,
              lineHeight: 1.16,
              unicodeBidi: "isolate",
              fontFeatureSettings: '"kern" 1, "ccmp" 1, "mark" 1, "mkmk" 1',
              textRendering: "optimizeLegibility",
              fontSynthesis: "none",
            }}
          >
            <GoldFoilText onLight={!isDark}>{rawOriginal}</GoldFoilText>
          </bdi>
        </BaselineGlide>

        {/* Transliteration + Phonetic Pill */}
        {(slide.transliteration || slide.phonetic) && (
          <MaskedLine delay={ch.beatStart("script")} duration={24} distance={24}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 14,
                marginTop: 6,
                marginBottom: 18,
              }}
            >
              {slide.transliteration && (
                <span
                  style={{
                    font: `500 30px/1 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                    color: ink,
                  }}
                >
                  {slide.transliteration}
                </span>
              )}
              {slide.phonetic && (
                <span
                  style={{
                    font: `500 16px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                    color: theme.inkMuted(slide.tone),
                    padding: "5px 12px",
                    borderRadius: 999,
                    background: theme.cardBg(slide.tone),
                    border: `1px solid ${theme.cardBorder(slide.tone)}`,
                  }}
                >
                  {slide.phonetic}
                </span>
              )}
            </div>
          </MaskedLine>
        )}

        {/* Flex-flow hairline divider — never collides with Greek or Hebrew glyph heights */}
        <div
          style={{
            width: `${Math.round(ruleP * 760)}px`,
            height: 1.5,
            background: `linear-gradient(90deg, transparent, ${accent} 18%, ${accent} 82%, transparent)`,
            opacity: 0.55 * ruleP,
            margin: "2px 0 14px",
          }}
        />

        {/* Root Meaning */}
        {meaningText && (
          <MaskedLine delay={ch.beatStart("body")} duration={28} distance={34}>
            <div
              style={{
                font: `400 ${meaningSize}px/1.34 ${FOUNDRY_FONTS.SATOSHI}`,
                color: ink,
                maxWidth: 920,
                marginTop: 6,
              }}
            >
              <RichText text={meaningText} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
        )}

        {/* Cross-Reference Chips */}
        {hasRefs && (
          <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap", justifyContent: "center" }}>
            {slide.crossRefs!.map((ref, idx) => {
              const p = ch.stagger("secondary", idx, 0.14, 0.6);
              return (
                <span
                  key={`${ref}-${idx}`}
                  style={{
                    font: `500 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                    letterSpacing: 2,
                    color: accent,
                    padding: "6px 12px",
                    borderRadius: 999,
                    background: theme.cardBg(slide.tone),
                    border: `1px solid ${theme.cardBorder(slide.tone)}`,
                    opacity: p,
                    transform: `translateY(${(1 - p) * 12}px)`,
                  }}
                >
                  {ref.toUpperCase()}
                </span>
              );
            })}
          </div>
        )}
      </SafeBox>
    </ThemeStage>
  );
};

/**
 * Biblical Book Overview ("You Are Here" Structural Progress Arc).
 * Shows the congregation exactly where today's passage sits inside the whole book,
 * cleanly supporting 3–8 sections and rendering optional `slide.body` today-context below!
 */
export const BookChapterOverviewLayout: React.FC<LayoutProps> = ({ slide, theme }) => {
  const ch = useChoreography(slide.motion);
  const ink = theme.ink(slide.tone);
  const accent = theme.accent(slide.tone);
  const sections =
    slide.bookSections && slide.bookSections.length > 0
      ? slide.bookSections
      : [
          { range: "Ch. 1–4", title: "Sin & Justification", active: false },
          { range: "Ch. 5–8", title: "Life in the Spirit", active: true },
          { range: "Ch. 9–11", title: "God’s Covenant Faithfulness", active: false },
          { range: "Ch. 12–16", title: "Transformed Living", active: false },
        ];
  const spineP = ch.beat("hero", 1.2);
  const isDense = sections.length >= 5;

  return (
    <ThemeStage themeId={theme.id} tone={slide.tone}>
      <SafeBox showGuides={slide.showGuides}>
        <KerningSettle delay={ch.beatStart("kicker")} duration={24} fromEm={0.26} toEm={0.18}>
          <div
            style={{
              font: `500 16px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: accent,
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            {slide.kicker ?? "WHERE WE ARE IN THE BOOK"}
          </div>
        </KerningSettle>

        <BaselineGlide delay={ch.beatStart("hero")} duration={26} style={{ marginBottom: isDense ? 24 : 34 }}>
          <AutoFitHeadline
            text={slide.bookName ?? slide.headline ?? "The Letter to the Romans"}
            fontFamily={FOUNDRY_FONTS.ZODIAK}
            fontWeight={500}
            maxWidth={980}
            minSize={34}
            maxSize={62}
            accentMode={theme.accentMode(slide.tone)}
            accentColor={accent}
            style={{ color: ink }}
          />
        </BaselineGlide>

        {/* Progress Spine + Chapter Section Cards (switches cleanly to wrapped grid when 5+ sections) */}
        <div style={{ position: "relative", width: 1004 }}>
          {!isDense && (
            <div
              style={{
                position: "absolute",
                left: 40,
                right: 40,
                top: 22,
                height: 2,
                background: theme.cardBorder(slide.tone),
              }}
            >
              <div
                style={{
                  width: `${spineP * 100}%`,
                  height: "100%",
                  background: accent,
                }}
              />
            </div>
          )}

          <div
            style={{
              display: isDense ? "grid" : "flex",
              gridTemplateColumns: isDense ? `repeat(${Math.min(4, Math.ceil(sections.length / 2))}, 1fr)` : undefined,
              gap: isDense ? 14 : 18,
              justifyContent: "space-between",
              position: "relative",
            }}
          >
            {sections.map((sec, idx) => {
              const p = ch.stagger("body", idx, 0.14, 0.72);
              const isAct = Boolean(sec.active);
              return (
                <div
                  key={`${sec.range}-${idx}`}
                  style={{
                    flex: isDense ? undefined : 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    opacity: p,
                    transform: `translateY(${(1 - p) * 20}px)`,
                  }}
                >
                  {!isDense && (
                    <div
                      style={{
                        width: isAct ? 22 : 14,
                        height: isAct ? 22 : 14,
                        borderRadius: "50%",
                        background: isAct ? accent : theme.bg(slide.tone),
                        border: `2.5px solid ${accent}`,
                        boxShadow: isAct ? `0 0 24px ${accent}` : "none",
                        marginTop: isAct ? 12 : 16,
                        marginBottom: 20,
                      }}
                    />
                  )}

                  <div
                    style={{
                      width: "100%",
                      padding: isDense ? "14px 14px" : "18px 16px",
                      borderRadius: 14,
                      background: isAct ? theme.cardBg(slide.tone) : "transparent",
                      border: `1.5px solid ${isAct ? accent : theme.cardBorder(slide.tone)}`,
                      opacity: isAct ? 1 : 0.66,
                      boxSizing: "border-box",
                    }}
                  >
                    <div
                      style={{
                        font: `600 14px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                        letterSpacing: 2,
                        color: accent,
                        marginBottom: 8,
                      }}
                    >
                      {sec.range.toUpperCase()}
                    </div>
                    <div
                      style={{
                        font: `${isAct ? 600 : 400} ${isDense ? 19 : 22}px/1.26 ${FOUNDRY_FONTS.SATOSHI}`,
                        color: ink,
                      }}
                    >
                      <RichText text={sec.title} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
                    </div>
                    {isAct && (
                      <div
                        style={{
                          marginTop: 10,
                          font: `600 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                          letterSpacing: 3,
                          color: accent,
                        }}
                      >
                        ● TODAY
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Today's Passage Context Footer (`slide.body`) */}
        {slide.body && (
          <MaskedLine delay={ch.beatStart("detail")} duration={24} distance={18}>
            <div
              style={{
                font: `400 22px/1.35 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                color: theme.inkMuted(slide.tone),
                marginTop: isDense ? 18 : 26,
                maxWidth: 920,
              }}
            >
              <RichText text={slide.body} accentMode={theme.accentMode(slide.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
        )}
      </SafeBox>
    </ThemeStage>
  );
};
