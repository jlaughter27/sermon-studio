import React from "react";
import { AbsoluteFill, interpolate, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { z } from "zod";
import {
  CinemaCamera,
  CinemaGrade,
  useCinemaCamera,
} from "../core/CinemaCamera";
import { clamp01, easeInOutCubic, easeOutCubic, useTimeline } from "../core/constants";
import { DepthPlateStage } from "../core/DepthPlateStage";
import { PeriodicParticles, SoftLightCone } from "../core/PeriodicMotion";
import {
  CustomRigPartSchema,
  PuppetActionSchema,
  PuppetActor,
  PuppetArchetypeSchema,
} from "../core/PuppetActor";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { ThreeSceneStage } from "../core/ThreeSceneStage";
import {
  MeasuredScriptureBlock,
  SacredRichText,
  TYPE_PROFILES,
  VariableAxisReveal,
} from "../core/TypeSystem";
import { SymbolMorph } from "../library/stages/VisualExegesisStage";

const CameraMoveEnum = z
  .enum(["push-in", "pull-reveal", "truck-right", "truck-left", "crane-rise", "still"])
  .default("push-in");

const ActorInstanceSchema = z.object({
  archetype: PuppetArchetypeSchema.default("shepherd"),
  action: PuppetActionSchema.default("shepherd-staff"),
  /** Normalized X in [0..1] across canvas width (supports moving actors via xEnd!) */
  xPct: z.number().default(0.32),
  xEndPct: z.number().optional(),
  /** Normalized ground/anchor Y in [0..1] */
  yPct: z.number().default(0.84),
  yEndPct: z.number().optional(),
  scale: z.number().default(1.0),
  flipX: z.boolean().default(false),
  storybook12fps: z.boolean().default(true),
  palette: z.enum(["storybook-warm", "chiaroscuro-silhouette"]).default("storybook-warm"),
  speed: z.number().default(1.0),
  phaseOffset: z.number().default(0),
  customParts: z.array(CustomRigPartSchema).optional(),
});

const BaseShotFields = {
  id: z.string(),
  durationFrames: z.number().int().min(45).default(210),
  cameraMove: CameraMoveEnum,
  kicker: z.string().optional(),
  caption: z.string().optional(),
  reference: z.string().optional(),
};

export const MicroFilmShotSchema = z.discriminatedUnion("kind", [
  z.object({
    ...BaseShotFields,
    kind: z.literal("depth-plate"),
    plate: z.string().default("plates/bethlehem-lantern.jpg"),
    depthMap: z.string().optional(),
    lighting: z.enum(["candlelight", "dawn-rays", "warm-desk", "none"]).default("candlelight"),
    focusFrom: z.number().min(0).max(1).default(0.25),
    focusTo: z.number().min(0).max(1).default(0.75),
    aperture: z.number().min(0).max(0.015).default(0.005),
    fogStrength: z.number().min(0).max(0.6).default(0.24),
  }),
  z.object({
    ...BaseShotFields,
    kind: z.literal("puppet-stage"),
    plate: z.string().optional(),
    skyMood: z.enum(["dawn-pasture", "twilight-valley", "golden-wilderness"]).default("dawn-pasture"),
    actors: z.array(ActorInstanceSchema).min(1),
  }),
  z.object({
    ...BaseShotFields,
    kind: z.literal("three-stage"),
    preset: z.enum(["sacred-colonnade", "starlit-wilderness"]).default("sacred-colonnade"),
    gltfSrc: z.string().optional(),
    gltfScale: z.number().default(1),
  }),
  z.object({
    ...BaseShotFields,
    kind: z.literal("symbol-morph"),
    fromSymbol: z.enum(["thorns", "crown", "sword", "plowshare", "scroll", "cross"]).default("thorns"),
    toSymbol: z.enum(["thorns", "crown", "sword", "plowshare", "scroll", "cross"]).default("crown"),
  }),
  z.object({
    ...BaseShotFields,
    kind: z.literal("title-card"),
    headline: z.string(),
    scripture: z.string().optional(),
  }),
]);

export const MicroFilmSchema = z.object({
  title: z.string(),
  grade: z
    .enum(["golden-hour", "moonlit-slate", "kodak-warm", "parchment-archival"])
    .default("golden-hour"),
  letterbox: z.enum(["none", "2.39"]).default("none"),
  transitionFrames: z.number().int().min(8).max(45).default(24),
  audioSrc: z.string().optional(),
  musicSrc: z.string().optional(),
  musicVolume: z.number().min(0).max(1).default(0.32),
  shots: z.array(MicroFilmShotSchema).min(1),
});

export type MicroFilmProps = z.infer<typeof MicroFilmSchema>;
export type MicroFilmShot = z.infer<typeof MicroFilmShotSchema>;

export function computeMicroFilmDuration(props: MicroFilmProps): number {
  const totalShots = props.shots.reduce((s, sh) => s + (sh.durationFrames ?? 210), 0);
  const overlaps = Math.max(0, props.shots.length - 1) * (props.transitionFrames ?? 24);
  return Math.max(90, totalShots - overlaps);
}

/** Whisper-Quiet Lower-Left Editorial Film Caption */
const EditorialFilmCaption: React.FC<{
  kicker?: string;
  caption?: string;
  reference?: string;
}> = ({ kicker, caption, reference }) => {
  const { frame, durationInFrames } = useTimeline();
  const safe = useSafeBox();
  const profile = TYPE_PROFILES["sacred-cinema"];
  if (!kicker && !caption) return null;

  const inP = easeOutCubic(clamp01((frame - 10) / 26));
  const outP = easeInOutCubic(clamp01((durationInFrames - 8 - frame) / 22));
  const op = Math.min(inP, outP);
  const yOff = (1 - inP) * 14;

  return (
    <div
      style={{
        position: "absolute",
        left: safe.left + 12,
        bottom: Math.max(36, safe.bottom + 14),
        maxWidth: Math.min(780, safe.width - 24),
        opacity: op,
        transform: `translateY(${yOff.toFixed(1)}px)`,
        pointerEvents: "none",
      }}
    >
      {kicker && (
        <div
          style={{
            font: `600 13px/1 ${profile.mono}`,
            letterSpacing: "0.24em",
            color: "#ecc978",
            textTransform: "uppercase",
            marginBottom: 10,
          }}
        >
          {kicker}
        </div>
      )}
      {caption && (
        <div
          style={{
            font: `450 30px/1.34 ${profile.body}`,
            color: "#faf6ee",
            textShadow: "0 6px 24px rgba(0, 0, 0, 0.85)",
          }}
        >
          <SacredRichText text={caption} accentMode="foil" accentColor="#ecc978" />
        </div>
      )}
      {reference && (
        <div
          style={{
            font: `600 13px/1 ${profile.mono}`,
            letterSpacing: "0.18em",
            color: "#d4c8b4",
            textTransform: "uppercase",
            marginTop: 10,
          }}
        >
          {reference}
        </div>
      )}
    </div>
  );
};

const DepthShotInner: React.FC<{ shot: Extract<MicroFilmShot, { kind: "depth-plate" }> }> = ({
  shot,
}) => {
  const cam = useCinemaCamera();
  const p = cam?.progress ?? 0;
  const focus = interpolate(p, [0, 1], [shot.focusFrom, shot.focusTo]);

  return (
    <DepthPlateStage
      plate={shot.plate}
      depthMap={shot.depthMap}
      cameraOffset={cam?.parallaxOffset}
      zoom={1.05}
      focusDepth={focus}
      aperture={shot.aperture}
      fogStrength={shot.fogStrength}
      lighting={shot.lighting}
      centerScrim="none"
      particles
    />
  );
};

const PuppetStageInner: React.FC<{ shot: Extract<MicroFilmShot, { kind: "puppet-stage" }> }> = ({
  shot,
}) => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const cam = useCinemaCamera();
  const p = cam?.progress ?? 0;

  const skyMap = {
    "dawn-pasture": "linear-gradient(180deg, #1b2838 0%, #4c3b4d 42%, #c98a5b 78%, #263020 100%)",
    "twilight-valley": "linear-gradient(180deg, #0d1522 0%, #1d2d44 52%, #3b4b59 82%, #141a17 100%)",
    "golden-wilderness": "linear-gradient(180deg, #241911 0%, #6b4423 48%, #d49b54 80%, #2a1d12 100%)",
  };

  return (
    <AbsoluteFill style={{ background: skyMap[shot.skyMood], overflow: "hidden" }}>
      {shot.plate && (
        <DepthPlateStage
          plate={shot.plate}
          cameraOffset={cam?.parallaxOffset}
          zoom={1.05}
          focusDepth={0.75}
          aperture={0.006}
          fogStrength={0.3}
          lighting="dawn-rays"
          centerScrim="none"
          particles={false}
        />
      )}

      {/* Layered Storybook Hills & Volumetric Dawn Cones */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <g style={{ mixBlendMode: "screen" }}>
          <SoftLightCone
            id={`ps-cone-${shot.id}`}
            originX={Math.round(width * 0.72)}
            originY={-30}
            angleDeg={112}
            length={Math.round(height * 1.15)}
            spreadWidth={Math.round(width * 0.34)}
            color="#ffe6a8"
            opacity={0.22}
          />
        </g>
        <path
          d={`M -40 ${height} L -40 ${Math.round(height * 0.72)} Q ${Math.round(width * 0.28)} ${Math.round(height * 0.63)} ${Math.round(width * 0.58)} ${Math.round(height * 0.74)} T ${width + 40} ${Math.round(height * 0.68)} L ${width + 40} ${height} Z`}
          fill="rgba(26, 32, 24, 0.72)"
        />
        <path
          d={`M -40 ${height} L -40 ${Math.round(height * 0.82)} Q ${Math.round(width * 0.36)} ${Math.round(height * 0.75)} ${Math.round(width * 0.74)} ${Math.round(height * 0.83)} T ${width + 40} ${Math.round(height * 0.79)} L ${width + 40} ${height} Z`}
          fill="#151912"
        />
      </svg>

      <PeriodicParticles t={t} width={width} height={height} count={34} primaryColor="#ffe3a1" seed={707} />

      {/* Articulated 2D IK Puppet Actors */}
      {shot.actors.map((ac, idx) => {
        const curXPct = ac.xEndPct != null ? interpolate(p, [0, 1], [ac.xPct, ac.xEndPct]) : ac.xPct;
        const curYPct = ac.yEndPct != null ? interpolate(p, [0, 1], [ac.yPct, ac.yEndPct]) : ac.yPct;
        return (
          <PuppetActor
            key={idx}
            archetype={ac.archetype}
            action={ac.action}
            x={curXPct * width}
            y={curYPct * height}
            scale={ac.scale}
            flipX={ac.flipX}
            storybook12fps={ac.storybook12fps}
            palette={ac.palette}
            speed={ac.speed}
            phaseOffset={ac.phaseOffset}
            customParts={ac.customParts}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const ShotView: React.FC<{ shot: MicroFilmShot; index: number }> = ({ shot, index }) => {
  const { frame, durationInFrames, t, width, height } = useTimeline();
  const profile = TYPE_PROFILES["sacred-cinema"];
  const morphP = clamp01((frame - 16) / Math.max(40, durationInFrames - 48));

  return (
    <AbsoluteFill>
      <CinemaCamera move={shot.cameraMove} seed={200 + index * 17}>
        {shot.kind === "depth-plate" && <DepthShotInner shot={shot} />}

        {shot.kind === "puppet-stage" && <PuppetStageInner shot={shot} />}

        {shot.kind === "three-stage" && (
          <ThreeSceneStage
            preset={shot.preset}
            gltfSrc={shot.gltfSrc}
            gltfScale={shot.gltfScale}
          />
        )}

        {shot.kind === "symbol-morph" && (
          <AbsoluteFill
            style={{
              background: "radial-gradient(ellipse 75% 85% at 50% 45%, #1c1611 0%, #0b0908 75%)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PeriodicParticles t={t} width={width} height={height} count={46} primaryColor="#ecc978" seed={808} />
            <SymbolMorph
              fromSymbol={shot.fromSymbol}
              toSymbol={shot.toSymbol}
              progress={morphP}
              size={240}
            />
          </AbsoluteFill>
        )}

        {shot.kind === "title-card" && (
          <AbsoluteFill
            style={{
              background: "radial-gradient(ellipse 75% 85% at 50% 50%, #191410 0%, #090807 78%)",
            }}
          >
            <PeriodicParticles t={t} width={width} height={height} count={38} primaryColor="#ecc978" seed={909} />
            <SafeBox style={{ gap: 20 }}>
              {shot.kicker && (
                <div
                  style={{
                    font: `600 14px/1 ${profile.mono}`,
                    letterSpacing: "0.26em",
                    color: "#ecc978",
                    textTransform: "uppercase",
                  }}
                >
                  {shot.kicker}
                </div>
              )}
              <div style={{ fontSize: 64, color: "#faf6ee", lineHeight: 1.06 }}>
                <VariableAxisReveal toWeight={680}>{shot.headline}</VariableAxisReveal>
              </div>
              {shot.scripture && (
                <MeasuredScriptureBlock
                  text={shot.scripture}
                  fontFamily={profile.body}
                  minSize={24}
                  maxSize={38}
                  maxHeight={180}
                  color="#dfd7c8"
                  accentColor="#ecc978"
                />
              )}
              {shot.reference && (
                <div
                  style={{
                    font: `600 14px/1 ${profile.mono}`,
                    letterSpacing: "0.22em",
                    color: "#ecc978",
                    textTransform: "uppercase",
                    marginTop: 6,
                  }}
                >
                  {shot.reference}
                </div>
              )}
            </SafeBox>
          </AbsoluteFill>
        )}
      </CinemaCamera>

      {shot.kind !== "title-card" && (
        <EditorialFilmCaption
          kicker={shot.kicker}
          caption={shot.caption}
          reference={shot.reference}
        />
      )}
    </AbsoluteFill>
  );
};

/**
 * Declarative Multi-Shot Cinematic Micro-Film Director (<NarrativeMicroFilm>).
 * Orchestrates 2.5D depth-parallax plates, 2D IK puppet character scenes, 3D sanctuary stages,
 * symbolic vector morphs, editorial title cards, `<TransitionSeries>` cross-dissolves,
 * `<Audio>` voiceover/music tracks, and unified `<CinemaGrade>` mastering.
 */
export const NarrativeMicroFilm: React.FC<MicroFilmProps> = (rawProps) => {
  const props = MicroFilmSchema.parse(rawProps);
  const transDur = props.transitionFrames;

  return (
    <CinemaGrade preset={props.grade} letterbox={props.letterbox}>
      {props.audioSrc && <Audio src={staticFile(props.audioSrc)} volume={1} />}
      {props.musicSrc && <Audio src={staticFile(props.musicSrc)} volume={props.musicVolume} />}

      <TransitionSeries>
        {props.shots.map((shot, idx) => (
          <React.Fragment key={shot.id}>
            <TransitionSeries.Sequence durationInFrames={shot.durationFrames}>
              <ShotView shot={shot} index={idx} />
            </TransitionSeries.Sequence>
            {idx < props.shots.length - 1 && (
              <TransitionSeries.Transition
                presentation={fade()}
                timing={linearTiming({ durationInFrames: transDur })}
              />
            )}
          </React.Fragment>
        ))}
      </TransitionSeries>
    </CinemaGrade>
  );
};
