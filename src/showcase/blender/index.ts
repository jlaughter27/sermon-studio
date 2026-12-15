import type { ShowcaseEntry } from "../types";
import { B1_LightShines, B1Schema } from "./B1_LightShines";
import { B2_Restored, B2Schema } from "./B2_Restored";
import { B3_PeaceBeStill, B3Schema } from "./B3_PeaceBeStill";
import { B4_FromASeed, B4Schema } from "./B4_FromASeed";
import { B5_FanIntoFlame, B5Schema } from "./B5_FanIntoFlame";
import { B6_Creation, B6Schema } from "./B6_Creation";
import { showcaseFrames } from "./FilmPlate";

/** Six Blender films (B6 is the 30-second Creation): 3D plates rendered by `npm run showcase:blender`, titles set by Remotion. */
export const BLENDER_SHOWCASE: ShowcaseEntry[] = [
  { id: "SHOW-BL-01-The-Light-Shines", component: B1_LightShines, schema: B1Schema, durationInFrames: showcaseFrames("b1_light") },
  { id: "SHOW-BL-02-Restored", component: B2_Restored, schema: B2Schema, durationInFrames: showcaseFrames("b2_restored") },
  { id: "SHOW-BL-03-Peace-Be-Still", component: B3_PeaceBeStill, schema: B3Schema, durationInFrames: showcaseFrames("b3_still") },
  { id: "SHOW-BL-04-From-A-Seed", component: B4_FromASeed, schema: B4Schema, durationInFrames: showcaseFrames("b4_seed") },
  { id: "SHOW-BL-05-Fan-Into-Flame", component: B5_FanIntoFlame, schema: B5Schema, durationInFrames: showcaseFrames("b5_gathered") },
  { id: "SHOW-BL-06-Creation", component: B6_Creation, schema: B6Schema, durationInFrames: showcaseFrames("b6_creation", 0, 900) },
];
