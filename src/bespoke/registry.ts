import React from "react";
import {
  AT11_HymnalCarillonSilence,
  AT12_PropheticWarpWeftLoom,
  AT13_KenosisDescendingSteps,
  AT14_StumpOfJesseGrowthRings,
  AT15_OpticalPrismJohn1Refraction,
} from "../samples/AdventTypeComplexVariations";
import {
  AH11_TornSilenceToGloriaStrings,
  AH12_WovenRagTapestryProphecy,
  AH13_SwordsToPlowsharesForge,
  AH14_StumpOfJesseWoodcutShoot,
  AH15_StormRagWavesStilled,
} from "../samples/AdventHopeComplexHeroes";
import {
  PEACE01_SeriesPeace,
  PEACE02_TruceVsPeace,
  PEACE03_Eph212Separated,
  PEACE04_WhatWallsBlocking,
  PEACE05_Wall1Sin,
  PEACE06_Wall2PastHurt,
  PEACE07_Wall3Resentment,
  PEACE08_Wall4Shame,
  PEACE09_Eph21314Breach,
  PEACE10_Eph215OneNewHumanity,
} from "./AdventPeacePartA";
import {
  PEACE11_WallTornDown,
  PEACE12_Eph21618CrossAccess,
  PEACE13_CourageTearDown,
  PEACE14_ChurchWallsDown,
  PEACE15_MangerToCross,
  PEACE16_Luke214GloriaHorizon,
  PEACE17_PromisePathProof,
  PEACE18_Rev2123NewJerusalem,
  PEACE19_Rev2145AllThingsNew,
  PEACE20_NoMoreDividingWalls,
} from "./AdventPeacePartB";

/**
 * First-Class Bespoke Context-Born Scene Registry (`layout: "bespoke-scene"`).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BESPOKE_SCENE_REGISTRY: Record<string, React.FC<any>> = {
  // Advent Week 2 — PEACE ("No More Dividing Walls" — 20 Bespoke Slides)
  "PEACE-01-Series-Peace": PEACE01_SeriesPeace,
  "PEACE-02-Truce-vs-Peace": PEACE02_TruceVsPeace,
  "PEACE-03-Eph-2-12": PEACE03_Eph212Separated,
  "PEACE-04-What-Walls-Blocking": PEACE04_WhatWallsBlocking,
  "PEACE-05-Wall-1-Sin": PEACE05_Wall1Sin,
  "PEACE-06-Wall-2-Past-Hurt": PEACE06_Wall2PastHurt,
  "PEACE-07-Wall-3-Resentment": PEACE07_Wall3Resentment,
  "PEACE-08-Wall-4-Shame": PEACE08_Wall4Shame,
  "PEACE-09-Eph-2-13-14": PEACE09_Eph21314Breach,
  "PEACE-10-Eph-2-15": PEACE10_Eph215OneNewHumanity,
  "PEACE-11-Wall-Torn-Down": PEACE11_WallTornDown,
  "PEACE-12-Eph-2-16-18": PEACE12_Eph21618CrossAccess,
  "PEACE-13-Courage-Tear-Down": PEACE13_CourageTearDown,
  "PEACE-14-Church-Walls-Down": PEACE14_ChurchWallsDown,
  "PEACE-15-Manger-To-Cross": PEACE15_MangerToCross,
  "PEACE-16-Luke-2-14": PEACE16_Luke214GloriaHorizon,
  "PEACE-17-Promise-Path-Proof": PEACE17_PromisePathProof,
  "PEACE-18-Rev-21-2-3": PEACE18_Rev2123NewJerusalem,
  "PEACE-19-Rev-21-4-5": PEACE19_Rev2145AllThingsNew,
  "PEACE-20-No-More-Dividing-Walls": PEACE20_NoMoreDividingWalls,

  // Additional Bespoke Showcase Studies
  "AT-11-Hymnal-Carillon-400Yr-Silence": AT11_HymnalCarillonSilence,
  "AT-12-Prophetic-Warp-Weft-Loom": AT12_PropheticWarpWeftLoom,
  "AT-13-Kenosis-Descending-Steps": AT13_KenosisDescendingSteps,
  "AT-14-Stump-Of-Jesse-Growth-Rings": AT14_StumpOfJesseGrowthRings,
  "AT-15-Optical-Prism-John1-5-Refraction": AT15_OpticalPrismJohn1Refraction,
  "AH-11-Torn-Silence-To-Gloria-Strings": AH11_TornSilenceToGloriaStrings,
  "AH-12-Woven-Rag-Tapestry-Prophecy": AH12_WovenRagTapestryProphecy,
  "AH-13-Swords-To-Plowshares-Forge": AH13_SwordsToPlowsharesForge,
  "AH-14-Stump-Of-Jesse-Woodcut-Shoot": AH14_StumpOfJesseWoodcutShoot,
  "AH-15-Storm-Rag-Waves-Stilled": AH15_StormRagWavesStilled,
};
