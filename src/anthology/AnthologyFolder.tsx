import React from "react";
import { Composition, Folder } from "remotion";
import { FPS, SAMPLE_FRAMES, WALL_H, WALL_W } from "../core/constants";
import { type AnthologyDesignSpec } from "./types";
import { WORLD01_OPTICS_DESIGNS } from "./world01-optics";
import { MONUMENTS_A_DESIGNS } from "./world02-monuments/MonumentsA";
import { MONUMENTS_B_DESIGNS } from "./world02-monuments/MonumentsB";
import { CINEMA_A_DESIGNS } from "./world03-cinema/CinemaA";
import { CINEMA_B_DESIGNS } from "./world03-cinema/CinemaB";
import { PRINTMAKING_A_DESIGNS } from "./world04-printmaking/PrintmakingA";
import { PRINTMAKING_B_DESIGNS } from "./world04-printmaking/PrintmakingB";
import { EXEGESIS_A_DESIGNS } from "./world05-exegesis/ExegesisA";
import { EXEGESIS_B_DESIGNS } from "./world05-exegesis/ExegesisB";
import { CARTOGRAPHY_A_DESIGNS } from "./world06-cartography/CartographyA";
import { CARTOGRAPHY_B_DESIGNS } from "./world06-cartography/CartographyB";
import { TACTILE_DESIGNS } from "./world07-tactile/TactileWorlds";
import { KINETIC_A_DESIGNS } from "./world08-kinetic/KineticA";
import { KINETIC_B_DESIGNS } from "./world08-kinetic/KineticB";
import { DATA_DESIGNS } from "./world09-data/DataWorlds";
import { BROADCAST_DESIGNS } from "./world10-broadcast/BroadcastWorlds";

export const ANTHOLOGY_DESIGNS: AnthologyDesignSpec[] = [
  ...WORLD01_OPTICS_DESIGNS,
  ...MONUMENTS_A_DESIGNS,
  ...MONUMENTS_B_DESIGNS,
  ...CINEMA_A_DESIGNS,
  ...CINEMA_B_DESIGNS,
  ...PRINTMAKING_A_DESIGNS,
  ...PRINTMAKING_B_DESIGNS,
  ...EXEGESIS_A_DESIGNS,
  ...EXEGESIS_B_DESIGNS,
  ...CARTOGRAPHY_A_DESIGNS,
  ...CARTOGRAPHY_B_DESIGNS,
  ...TACTILE_DESIGNS,
  ...KINETIC_A_DESIGNS,
  ...KINETIC_B_DESIGNS,
  ...DATA_DESIGNS,
  ...BROADCAST_DESIGNS,
];

const WORLD_FOLDER_NAMES: Record<string, string> = {
  W01: "W01-Physical-Optics",
  W02: "W02-3D-Monuments",
  W03: "W03-A24-Cinema",
  W04: "W04-Fine-Art-Printmaking",
  W05: "W05-Biblical-Exegesis",
  W06: "W06-Cartography-Architecture",
  W07: "W07-Tactile-Craft",
  W08: "W08-Swiss-Kinetic-Type",
  W09: "W09-Cymatics-And-Data",
  W10: "W10-Multi-Surface-Broadcast",
};

export const AnthologyFolder: React.FC = () => {
  if (ANTHOLOGY_DESIGNS.length === 0) return null;

  const worlds = Array.from(new Set(ANTHOLOGY_DESIGNS.map((d) => d.world)));

  return (
    <Folder name="09-Anthology-50-Showcase">
      {worlds.map((wKey) => {
        const items = ANTHOLOGY_DESIGNS.filter((d) => d.world === wKey);
        return (
          <Folder key={wKey} name={WORLD_FOLDER_NAMES[wKey] ?? wKey}>
            {items.map((spec) => (
              <Composition
                key={spec.id}
                id={spec.id}
                component={spec.component}
                defaultProps={spec.defaultProps ?? { showGuides: false }}
                calculateMetadata={spec.calculateMetadata}
                durationInFrames={spec.durationInFrames ?? SAMPLE_FRAMES}
                fps={spec.fps ?? FPS}
                width={spec.width ?? WALL_W}
                height={spec.height ?? WALL_H}
              />
            ))}
          </Folder>
        );
      })}
    </Folder>
  );
};
