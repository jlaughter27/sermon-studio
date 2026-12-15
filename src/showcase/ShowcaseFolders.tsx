import React from "react";
import { Composition, Folder } from "remotion";
import { FPS } from "../core/constants";
import { SLIDE_SHOWCASE } from "./slides";
import type { ShowcaseEntry } from "./types";

/**
 * The showcase is made for an ultra-wide 1900×700 LED wall, so it keeps that canvas whatever screen
 * church.config.json describes. On a 16:9 screen its titles would otherwise be sized for a different safe box.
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

/** The showcase folders in the Studio. */
export const ShowcaseFolders: React.FC = () => (
  <>
    <Folder name="00E-Showcase-Slide-Animation">{register(SLIDE_SHOWCASE)}</Folder>
  </>
);
