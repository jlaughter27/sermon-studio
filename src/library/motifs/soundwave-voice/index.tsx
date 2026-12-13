import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { createSmoothSvgPath, useAudioData, visualizeAudioWaveform } from "@remotion/media-utils";
import { AutoFitHeadline } from "../../../core/AutoFitText";
import { SafeBox } from "../../../core/SafeBox";
import { MetallicFoilText } from "../../../core/Materials";
import { WALL_H, WALL_W } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

export interface SoundwaveVoiceProps {
  kicker?: string;
  headline?: string;
  subtitle?: string;
  /** Optional staticFile() or URL to a 48kHz PCM WAV voice recording */
  audioSrc?: string;
  showGuides?: boolean;
}

const SAMPLE_COUNT = 72;

/**
 * Deterministic harmonic vocal-cadence waveform fallback when no `audioSrc` is supplied.
 * Zero Math.random(); driven purely from `frame` so studio preview & QA are 100% reproducible.
 */
function syntheticVoiceSamples(frame: number, durationInFrames: number): number[] {
  const phase = (frame / Math.max(1, durationInFrames)) * Math.PI * 8;
  const syllableEnvelope = 0.55 + 0.45 * Math.pow(Math.sin(phase * 1.35), 2);
  const out: number[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / (SAMPLE_COUNT - 1);
    const windowBell = Math.sin(u * Math.PI);
    const wave =
      Math.sin(u * Math.PI * 9 + phase * 2.2) * 0.48 +
      Math.sin(u * Math.PI * 19 - phase * 3.1) * 0.28 +
      Math.cos(u * Math.PI * 5 + phase * 1.1) * 0.24;
    out.push(wave * windowBell * syllableEnvelope * 0.88);
  }
  return out;
}

const AudioDrivenSamples: React.FC<{
  audioSrc: string;
  children: (samples: number[]) => React.ReactNode;
}> = ({ audioSrc, children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const resolvedSrc = /^https?:\/\/|^data:|^blob:|^\//.test(audioSrc) ? audioSrc : staticFile(audioSrc);
  const audioData = useAudioData(resolvedSrc);

  const samples = audioData
    ? visualizeAudioWaveform({
        fps,
        frame,
        audioData,
        numberOfSamples: SAMPLE_COUNT,
        windowInSeconds: 0.45,
        normalize: true,
      })
    : syntheticVoiceSamples(frame, durationInFrames);

  return (
    <>
      {children(samples)}
      <Audio src={resolvedSrc} />
    </>
  );
};

const SoundwaveCanvas: React.FC<{
  samples: number[];
  kicker: string;
  headline: string;
  subtitle: string;
  showGuides: boolean;
}> = ({ samples, kicker, headline, subtitle, showGuides }) => {
  const uid = React.useId().replace(/:/g, "");
  const goldGradId = `voiceGold-${uid}`;
  const echoGradId = `voiceEcho-${uid}`;
  const centerY = 502;
  const maxAmp = 88;
  const xStart = 120;
  const xEnd = WALL_W - 120;

  const upperPoints = samples.map((v, i) => {
    const u = i / (samples.length - 1);
    const x = xStart + u * (xEnd - xStart);
    const y = centerY - Math.abs(v) * maxAmp;
    return { x, y };
  });

  const lowerPoints = samples.map((v, i) => {
    const u = i / (samples.length - 1);
    const x = xStart + u * (xEnd - xStart);
    const y = centerY + Math.abs(v) * maxAmp * 0.72;
    return { x, y };
  });

  const signedPoints = samples.map((v, i) => {
    const u = i / (samples.length - 1);
    const x = xStart + u * (xEnd - xStart);
    const y = centerY - v * maxAmp * 0.85;
    return { x, y };
  });

  const upperPath = createSmoothSvgPath({ points: upperPoints });
  const lowerPath = createSmoothSvgPath({ points: lowerPoints });
  const corePath = createSmoothSvgPath({ points: signedPoints });

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 92% 95% at 50% 42%, #131e30 0%, #09101a 56%, #05080d 100%)",
        overflow: "hidden",
      }}
    >
      {/* Subtle acoustic ribbon bed across full 1900px wall */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d4af37" stopOpacity="0" />
            <stop offset="22%" stopColor="#e6c781" stopOpacity="0.88" />
            <stop offset="50%" stopColor="#fff2cf" stopOpacity="1" />
            <stop offset="78%" stopColor="#e6c781" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#d4af37" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={echoGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7db8e8" stopOpacity="0" />
            <stop offset="30%" stopColor="#7db8e8" stopOpacity="0.42" />
            <stop offset="70%" stopColor="#7db8e8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#7db8e8" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Quiet horizon baseline */}
        <line
          x1={xStart}
          y1={centerY}
          x2={xEnd}
          y2={centerY}
          stroke="rgba(230, 199, 129, 0.2)"
          strokeWidth={1.5}
        />

        {/* Harmonic acoustic envelope curves */}
        <path d={upperPath} fill="none" stroke={`url(#${echoGradId})`} strokeWidth={3} />
        <path d={lowerPath} fill="none" stroke={`url(#${echoGradId})`} strokeWidth={2.5} opacity={0.75} />
        <path d={corePath} fill="none" stroke={`url(#${goldGradId})`} strokeWidth={4.2} strokeLinecap="round" />
      </svg>

      {/* Editorial scripture typography cleanly positioned above the acoustic wave */}
      <SafeBox showGuides={showGuides} style={{ justifyContent: "flex-start", paddingTop: 96 }}>
        {kicker && (
          <KerningSettle delay={8} duration={24} fromEm={0.28} toEm={0.18}>
            <div
              style={{
                font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                color: "#e6c781",
                textTransform: "uppercase",
                marginBottom: 16,
              }}
            >
              {kicker}
            </div>
          </KerningSettle>
        )}

        <BaselineGlide delay={18} duration={26}>
          <AutoFitHeadline
            text={`*${headline.replace(/\*/g, "")}*`}
            fontFamily={FOUNDRY_FONTS.BOSKA}
            fontWeight={500}
            maxWidth={980}
            minSize={42}
            maxSize={80}
            accentMode="foil"
            style={{ textShadow: "0 10px 30px rgba(0,0,0,0.7)" }}
          />
        </BaselineGlide>

        <BaselineGlide delay={32} duration={26}>
          <div
            style={{
              font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
              color: "#f3efe6",
              marginTop: 16,
              maxWidth: 780,
            }}
          >
            {subtitle}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

export const SoundwaveVoiceMotif: React.FC<SoundwaveVoiceProps> = ({
  kicker = "PSALM 29:4 · THE VOICE OF THE LORD",
  headline = "He Spoke, and It Came to Be",
  subtitle = "Real-time acoustic scripture and sermon-audio waveform rendered in golden silk.",
  audioSrc,
  showGuides = false,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  if (audioSrc) {
    return (
      <AudioDrivenSamples audioSrc={audioSrc}>
        {(samples) => (
          <SoundwaveCanvas
            samples={samples}
            kicker={kicker}
            headline={headline}
            subtitle={subtitle}
            showGuides={showGuides}
          />
        )}
      </AudioDrivenSamples>
    );
  }

  const samples = syntheticVoiceSamples(frame, durationInFrames);
  return (
    <SoundwaveCanvas
      samples={samples}
      kicker={kicker}
      headline={headline}
      subtitle={subtitle}
      showGuides={showGuides}
    />
  );
};
