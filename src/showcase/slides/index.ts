import type { ShowcaseEntry } from "../types";
import { SL01_GoldLeafTitle, SL01Schema } from "./SL01_GoldLeafTitle";
import { SL02_ReadAlongScripture, SL02Schema } from "./SL02_ReadAlongScripture";
import { SL03_WindowWord, SL03Schema } from "./SL03_WindowWord";
import { SL04_HingedTriptych, SL04Schema } from "./SL04_HingedTriptych";
import { SL05_Constellation, SL05Schema } from "./SL05_Constellation";
import { SLIDE_SHOWCASE_FRAMES } from "./shared";

/** Five slide-animation showcases (Remotion only, no Blender needed). */
export const SLIDE_SHOWCASE: ShowcaseEntry[] = [
  { id: "SHOW-SL-01-Gold-Leaf-Title", component: SL01_GoldLeafTitle, schema: SL01Schema, durationInFrames: SLIDE_SHOWCASE_FRAMES },
  { id: "SHOW-SL-02-Read-Along-Scripture", component: SL02_ReadAlongScripture, schema: SL02Schema, durationInFrames: SLIDE_SHOWCASE_FRAMES },
  { id: "SHOW-SL-03-Window-Word", component: SL03_WindowWord, schema: SL03Schema, durationInFrames: SLIDE_SHOWCASE_FRAMES },
  { id: "SHOW-SL-04-Hinged-Triptych", component: SL04_HingedTriptych, schema: SL04Schema, durationInFrames: SLIDE_SHOWCASE_FRAMES },
  { id: "SHOW-SL-05-Constellation", component: SL05_Constellation, schema: SL05Schema, durationInFrames: SLIDE_SHOWCASE_FRAMES },
];
