import React from "react";
import { type CalculateMetadataFunction } from "remotion";

export type AnthologyCompProps = {
  showGuides?: boolean;
  [key: string]: unknown;
};

export interface AnthologyDesignSpec {
  id: string;
  world: string;
  number: number;
  title: string;
  component: React.FC<AnthologyCompProps>;
  width?: number;
  height?: number;
  durationInFrames?: number;
  fps?: number;
  defaultProps?: AnthologyCompProps;
  calculateMetadata?: CalculateMetadataFunction<AnthologyCompProps>;
}
