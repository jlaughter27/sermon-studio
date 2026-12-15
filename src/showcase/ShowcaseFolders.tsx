import React from "react";
import { Composition, Folder } from "remotion";
import { FPS } from "../core/constants";
import { BLENDER_SHOWCASE } from "./blender";
import { SLIDE_SHOWCASE } from "./slides";
import type { ShowcaseEntry } from "./types";

/**
 * The showcase is made for an ultra-wide 1900×700 LED wall (the Blender films are rendered at that size),
 * so it keeps that canvas whatever screen church.config.json describes. On a 16:9 screen the films would
 * otherwise lose a third of their width, and the titles would be sized for a different safe box.
 */
const SHOWCASE_W = 1900;
const SHOWCASE_H = 700;

const register = (entries: ShowcaseEntry[]) =>
  entries.map(({ id, component, schema, durationInFrames }) => (
    <Composition
      key={id}
      id={id}
      component={component}
      schema={schema}
      defaultProps={schema.parse({})}
      durationInFrames={durationInFrames}
      fps={FPS}
      width={SHOWCASE_W}
      height={SHOWCASE_H}
    />
  ));

/** The two showcase sets: six Blender films and five slide animations. */
export const ShowcaseFolders: React.FC = () => (
  <>
    <Folder name="00D-Showcase-Blender-Films">{register(BLENDER_SHOWCASE)}</Folder>
    <Folder name="00E-Showcase-Slide-Animation">{register(SLIDE_SHOWCASE)}</Folder>
  </>
);
