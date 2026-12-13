import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import { Audio } from "@remotion/media";
import { AutoFitHeadline } from "../core/AutoFitText";
import { FOUNDRY_FONTS } from "../library/tokens/foundryFonts";

/**
 * Built-in sample sermon excerpt with preserved leading spaces
 * so VerticalReel previews & QA-renders cleanly before running `npm run reel:transcribe`.
 */
export const SAMPLE_REEL_CAPTIONS: Caption[] = [
  { text: "Biblical", startMs: 0, endMs: 420, timestampMs: 210, confidence: 0.99 },
  { text: " peace", startMs: 420, endMs: 820, timestampMs: 620, confidence: 0.99 },
  { text: " is", startMs: 820, endMs: 1020, timestampMs: 920, confidence: 0.99 },
  { text: " not", startMs: 1020, endMs: 1280, timestampMs: 1150, confidence: 0.99 },
  { text: " the", startMs: 1280, endMs: 1460, timestampMs: 1370, confidence: 0.99 },
  { text: " absence", startMs: 1460, endMs: 1960, timestampMs: 1710, confidence: 0.98 },
  { text: " of", startMs: 1960, endMs: 2160, timestampMs: 2060, confidence: 0.99 },
  { text: " trouble—", startMs: 2160, endMs: 2780, timestampMs: 2470, confidence: 0.98 },
  { text: " it", startMs: 2820, endMs: 3020, timestampMs: 2920, confidence: 0.99 },
  { text: " is", startMs: 3020, endMs: 3240, timestampMs: 3130, confidence: 0.99 },
  { text: " the", startMs: 3240, endMs: 3420, timestampMs: 3330, confidence: 0.99 },
  { text: " presence", startMs: 3420, endMs: 3980, timestampMs: 3700, confidence: 0.99 },
  { text: " of", startMs: 3980, endMs: 4180, timestampMs: 4080, confidence: 0.99 },
  { text: " the", startMs: 4180, endMs: 4380, timestampMs: 4280, confidence: 0.99 },
  { text: " Prince", startMs: 4380, endMs: 4840, timestampMs: 4610, confidence: 0.99 },
  { text: " of", startMs: 4840, endMs: 5040, timestampMs: 4940, confidence: 0.99 },
  { text: " Peace.", startMs: 5040, endMs: 5800, timestampMs: 5420, confidence: 0.99 },
];

export interface VerticalReelProps {
  seriesKicker?: string;
  headline?: string;
  speaker?: string;
  scriptureRef?: string;
  captions?: Caption[];
  audioSrc?: string;
  combineTokensWithinMilliseconds?: number;
}

/**
 * 9:16 (1080x1920) Editorial Sermon Reel
 * Uses `@remotion/captions` `createTikTokStyleCaptions` rendered with refined
 * `Satoshi` / `Boska` LuminanceWave typography — warm gold illumination on the active word,
 * anti-halation off-white on spoken words, calm muted ink on upcoming words.
 */
export const VerticalReel: React.FC<VerticalReelProps> = ({
  seriesKicker = "ADVENT 2026 · WEEK 2",
  headline = "The Presence of Peace",
  speaker = "Pastor Sam",
  scriptureRef = "ISAIAH 9:6 · ESV",
  captions = SAMPLE_REEL_CAPTIONS,
  audioSrc,
  combineTokensWithinMilliseconds = 2000,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;

  const { pages } = useMemo(
    () =>
      captions.length > 0
        ? createTikTokStyleCaptions({
            captions,
            combineTokensWithinMilliseconds,
          })
        : { pages: [] },
    [captions, combineTokensWithinMilliseconds]
  );

  const activePage = useMemo(() => {
    for (let i = pages.length - 1; i >= 0; i--) {
      if (currentMs >= pages[i].startMs) {
        const lastToken = pages[i].tokens[pages[i].tokens.length - 1];
        // Clear stale caption page after 1.2s of pastoral silence
        if (lastToken && currentMs > lastToken.toMs + 1200) return null;
        return pages[i];
      }
    }
    return pages[0] ?? null;
  }, [pages, currentMs]);

  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100);
  const ambientDrift = Math.sin((frame / Math.max(1, durationInFrames)) * Math.PI * 2) * 32;
  const resolvedAudio =
    audioSrc && !/^https?:\/\/|^data:|^blob:|^\//.test(audioSrc) ? staticFile(audioSrc) : audioSrc;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 95% 65% at 50% 24%, #1d2c42 0%, #0d1522 52%, #06090f 100%)",
        overflow: "hidden",
        color: "#f3efe6",
      }}
    >
      {/* Subtle drifting sanctuary gold light aura */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "30%",
          width: 820,
          height: 820,
          transform: `translate(-50%, -50%) translateY(${ambientDrift}px)`,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(236, 201, 120, 0.16) 0%, rgba(236, 201, 120, 0.04) 45%, transparent 72%)",
          pointerEvents: "none",
        }}
      />

      {/* Top safe-zone editorial header (avoids TikTok/Reels top chrome) */}
      <div
        style={{
          position: "absolute",
          top: 155,
          left: 88,
          right: 88,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <div
          style={{
            font: `500 22px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
            letterSpacing: "0.22em",
            color: "#e6c781",
            textTransform: "uppercase",
            marginBottom: 24,
          }}
        >
          {seriesKicker}
        </div>
        <AutoFitHeadline
          text={`*${headline.replace(/\*/g, "")}*`}
          fontFamily={FOUNDRY_FONTS.BOSKA}
          fontWeight={500}
          maxWidth={904}
          minSize={44}
          maxSize={84}
          accentMode="foil"
          style={{
            letterSpacing: "-0.015em",
            textShadow: "0 12px 32px rgba(0,0,0,0.65)",
          }}
        />
        <div
          style={{
            width: 140,
            height: 1.5,
            background: "linear-gradient(90deg, transparent, rgba(230,199,129,0.65), transparent)",
            marginTop: 30,
          }}
        />
      </div>

      {/* Center Editorial LuminanceWave Captions (clears TikTok/Reels right-rail icons at x <= 944) */}
      <div
        style={{
          position: "absolute",
          top: 560,
          bottom: 430,
          left: 112,
          right: 136,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {activePage && (
          <div
            style={{
              textAlign: "center",
              font: `500 68px/1.34 ${FOUNDRY_FONTS.SATOSHI}`,
              letterSpacing: "-0.015em",
              textShadow: "0 10px 28px rgba(0,0,0,0.7)",
              overflowWrap: "break-word",
            }}
          >
            {activePage.tokens.map((tok, idx) => {
              const isActive = currentMs >= tok.fromMs && currentMs < tok.toMs;
              const isSpoken = currentMs >= tok.toMs;
              const tokenStartFrame = Math.floor((tok.fromMs / 1000) * fps);
              const lift = spring({
                frame: Math.max(0, frame - tokenStartFrame),
                fps,
                config: { damping: 24, stiffness: 180, mass: 0.7 },
              });
              const yOffset = isActive ? interpolate(lift, [0, 1], [6, 0]) : 0;
              const hasLeadSpace = /^\s/.test(tok.text);
              const wordText = tok.text.trimStart();

              return (
                <React.Fragment key={`${tok.fromMs}-${idx}`}>
                  {hasLeadSpace && idx > 0 ? " " : null}
                  <span
                    style={{
                      display: "inline-block",
                      transform: `translateY(${yOffset}px)`,
                      color: isActive
                        ? "#f4d58d"
                        : isSpoken
                          ? "#f3efe6"
                          : "rgba(243, 239, 230, 0.36)",
                      textShadow: isActive
                        ? "0 0 28px rgba(244, 213, 141, 0.45), 0 8px 24px rgba(0,0,0,0.75)"
                        : "0 8px 24px rgba(0,0,0,0.65)",
                    }}
                  >
                    {wordText}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom editorial footer (above social UI chrome) */}
      <div
        style={{
          position: "absolute",
          bottom: 210,
          left: 96,
          right: 96,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            font: `500 22px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
            letterSpacing: "0.18em",
            color: "rgba(243, 239, 230, 0.78)",
          }}
        >
          <span>{speaker.toUpperCase()}</span>
          <span style={{ color: "#e6c781" }}>·</span>
          <span style={{ color: "#e6c781" }}>{scriptureRef}</span>
        </div>

        {/* Hairline playback progress bar */}
        <div
          style={{
            width: "100%",
            height: 3,
            borderRadius: 99,
            background: "rgba(243, 239, 230, 0.14)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progressPct}%`,
              height: "100%",
              background: "linear-gradient(90deg, #b88a32, #f4d58d)",
            }}
          />
        </div>
      </div>

      {resolvedAudio ? <Audio src={resolvedAudio} /> : null}
    </AbsoluteFill>
  );
};
