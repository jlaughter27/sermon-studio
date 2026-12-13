import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Audio } from "@remotion/media";
import { SafeBox } from "../../core/SafeBox";
import { MetallicFoilText } from "../../core/Materials";

type MetalType = "gold" | "silver" | "copper";
import { FOUNDRY_FONTS } from "../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../primitives/WordMotion";
import { CosmicSparkMotif } from "../motifs/cosmic-spark";
import { TornVeilLightMotif } from "../motifs/torn-veil-light";
import { ConstellationPromiseMotif } from "../motifs/constellation-promise";

const BumperTitleLockup: React.FC<{
  seriesKicker: string;
  seriesTitle: string;
  seriesSubtitle: string;
  metal: MetalType;
  showGuides?: boolean;
}> = ({ seriesKicker, seriesTitle, seriesSubtitle, metal, showGuides = false }) => {
  const frame = useCurrentFrame();
  const sheen = interpolate(frame, [0, 120], [-25, 125], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 90% 95% at 50% 48%, #152236 0%, #09101a 58%, #04070c 100%)",
        overflow: "hidden",
      }}
    >
      {/* Subtle architectural hairlines in outer wings */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: `linear-gradient(108deg, transparent ${sheen - 12}%, rgba(244,213,141,0.09) ${sheen}%, transparent ${sheen + 12}%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          top: 56,
          height: 1,
          background:
            "linear-gradient(90deg, transparent, rgba(212,175,55,0.34) 22%, rgba(212,175,55,0.34) 78%, transparent)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          bottom: 56,
          height: 1,
          background:
            "linear-gradient(90deg, transparent, rgba(212,175,55,0.34) 22%, rgba(212,175,55,0.34) 78%, transparent)",
        }}
      />

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={8} duration={26} fromEm={0.34} toEm={0.22}>
          <div
            style={{
              font: `500 18px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: "#e6c781",
              textTransform: "uppercase",
              marginBottom: 24,
            }}
          >
            {seriesKicker}
          </div>
        </KerningSettle>

        <BaselineGlide delay={16} duration={28}>
          <div
            style={{
              font: `500 104px/0.98 ${FOUNDRY_FONTS.BOSKA}`,
              letterSpacing: "-0.015em",
              textShadow: "0 14px 40px rgba(0,0,0,0.72)",
            }}
          >
            <MetallicFoilText metal={metal}>{seriesTitle}</MetallicFoilText>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={34} duration={26}>
          <div
            style={{
              font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
              color: "#f2ece1",
              marginTop: 22,
              maxWidth: 780,
            }}
          >
            {seriesSubtitle}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

export interface SeriesIntroBumperProps {
  seriesKicker?: string;
  seriesTitle?: string;
  seriesSubtitle?: string;
  metal?: MetalType;
  audioSrc?: string;
  audioVolume?: number;
  showGuides?: boolean;
}

/**
 * 15-second (450f @ 30fps) Series Intro Bumper
 * Chains 4 scenes with true overlapping TransitionSeries transitions (zero 1-frame hard-cut bleed!):
 *   Scene 1 (145f): Cosmic Spark -> Fade Transition (20f)
 *   Scene 2 (125f): Torn Veil Light -> Slide Transition (20f)
 *   Scene 3 (125f): Constellation Promise -> Fade Transition (20f)
 *   Scene 4 (115f): Series Title Lockup
 * Total duration: 145 + 125 + 125 + 115 - 60 = 450 frames (15.0s).
 * Optional <Audio> lives as a sibling to <TransitionSeries> (never inside it).
 */
export const SeriesIntroBumper: React.FC<SeriesIntroBumperProps> = ({
  seriesKicker = "WINTER SERIES · GOSPEL OF JOHN",
  seriesTitle = "Light in the Darkness",
  seriesSubtitle = "The light shines in the darkness, and the darkness has not overcome it.",
  metal = "gold",
  audioSrc,
  audioVolume = 0.85,
  showGuides = false,
}) => {
  const frame = useCurrentFrame();
  // Subtle golden light-leak flashes peaking smoothly across the two fade transitions (f125..145 & f330..350)
  const flash1 = frame >= 120 && frame <= 150 ? Math.sin(((frame - 120) / 30) * Math.PI) : 0;
  const flash2 = frame >= 325 && frame <= 355 ? Math.sin(((frame - 325) / 30) * Math.PI) : 0;
  const flash = Math.max(flash1, flash2);
  const resolvedAudio =
    audioSrc && !/^https?:\/\/|^data:|^blob:|^\//.test(audioSrc) ? staticFile(audioSrc) : audioSrc;

  return (
    <AbsoluteFill style={{ background: "#05070c", overflow: "hidden" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={145}>
          <CosmicSparkMotif
            kicker="GENESIS 1:3 · IN THE BEGINNING"
            headline="Let There Be Light"
            subtitle="From a single spoken word, galaxies unfold."
            showGuides={showGuides}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={125}>
          <TornVeilLightMotif
            kicker="HEBREWS 10:19 · OPEN ACCESS"
            headline="The Veil Is Torn"
            subtitle="Mercy breaks through from top to bottom."
            showGuides={showGuides}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={125}>
          <ConstellationPromiseMotif
            kicker="GENESIS 15:5 · UNBROKEN COVENANT"
            headline="Look Toward Heaven"
            subtitle="Every promise fulfilled in Christ."
            showGuides={showGuides}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={115}>
          <BumperTitleLockup
            seriesKicker={seriesKicker}
            seriesTitle={seriesTitle}
            seriesSubtitle={seriesSubtitle}
            metal={metal}
            showGuides={showGuides}
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {flash > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            mixBlendMode: "screen",
            opacity: flash * 0.62,
            background:
              "radial-gradient(ellipse 65% 85% at 50% 50%, rgba(255, 224, 152, 0.85) 0%, rgba(226, 156, 74, 0.35) 45%, transparent 80%)",
          }}
        />
      )}

      {resolvedAudio ? <Audio src={resolvedAudio} volume={audioVolume} /> : null}
    </AbsoluteFill>
  );
};
