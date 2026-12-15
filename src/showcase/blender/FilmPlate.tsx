import React from "react";
import { AbsoluteFill, Freeze, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { FONTS } from "../../core/fonts";
import { staticFileListed } from "../../core/staticFiles";
import lengths from "./films.json";

export type FilmId = keyof typeof lengths;

/** Frames in a rendered film (written by `npm run showcase:blender`). */
export const filmFrames = (film: FilmId): number => lengths[film];

/** Total showcase length: the film plus a held ending, never shorter than `min` frames. */
export const showcaseFrames = (film: FilmId, hold = 60, min = 210): number => Math.max(min, filmFrames(film) + hold);

/**
 * Plays a rendered Blender film once and then holds its last frame (the booth standard).
 * If the film has not been rendered on this computer, it says how to make it instead of failing.
 */
export const FilmPlate: React.FC<{ film: FilmId }> = ({ film }) => {
  const frame = useCurrentFrame();
  const file = `showcase/blender/${film}.mp4`;
  if (staticFileListed(file) === false) return <MissingFilm film={film} />;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Freeze frame={Math.min(frame, filmFrames(film) - 1)}>
        <OffthreadVideo src={staticFile(file)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Freeze>
    </AbsoluteFill>
  );
};

const MissingFilm: React.FC<{ film: FilmId }> = ({ film }) => (
  <AbsoluteFill style={{ backgroundColor: "#0b0a09", alignItems: "center", justifyContent: "center", color: "#e9e1d0", fontFamily: FONTS.SANS, fontSize: 30, textAlign: "center", lineHeight: 1.5 }}>
    This Blender film has not been rendered yet.
    <br />
    Run: npm run showcase:blender -- --only={film}
  </AbsoluteFill>
);

/** A soft dark wash behind words on a busy picture (a gradient, not a blur). */
export const Scrim: React.FC<{ side: "left" | "right" | "bottom" | "top" | "centre"; strength?: number; opacity?: number }> = ({ side, strength = 0.55, opacity = 1 }) => {
  const c = `rgba(0,0,0,${strength})`;
  const bg =
    side === "left" ? `linear-gradient(90deg, ${c} 0%, ${c} 30%, rgba(0,0,0,0) 62%)`
    : side === "right" ? `linear-gradient(270deg, ${c} 0%, ${c} 30%, rgba(0,0,0,0) 62%)`
    : side === "bottom" ? `linear-gradient(0deg, ${c} 0%, ${c} 18%, rgba(0,0,0,0) 52%)`
    : side === "top" ? `linear-gradient(180deg, ${c} 0%, ${c} 16%, rgba(0,0,0,0) 50%)`
    : `radial-gradient(ellipse 42% 60% at 50% 50%, ${c} 0%, rgba(0,0,0,0) 100%)`;
  return <AbsoluteFill style={{ background: bg, opacity }} />;
};

export const WARM_WHITE = "#f8f3e8";
export const SOFT_SHADOW = "0 2px 22px rgba(0,0,0,0.6), 0 0 2px rgba(0,0,0,0.35)";
