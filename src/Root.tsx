import React from "react";
import { Composition, Folder } from "remotion";
import { CHURCH_CONFIG } from "./core/churchConfig";
import { FPS, SAMPLE_FRAMES, WALL_H, WALL_W } from "./core/constants";
import { RENDER_TARGETS, SlideSpec, SlideSpecSchema } from "./core/schema";
import {
  extractSlideSummary,
  LivestreamLowerThird,
  SlideRenderer,
  SocialQuoteCard,
} from "./layouts/DeckRenderer";
import { ACTIVE_DECK } from "./activeDeck";
import { ShowcaseFolders } from "./showcase/ShowcaseFolders";
import { ScreenTest } from "./core/ScreenTest";
import { CosmicSparkMotif } from "./library/motifs/cosmic-spark";
import { NeuralPathwaysMotif } from "./library/motifs/neural-pathways";
import { BiblicalMapMotif } from "./library/motifs/biblical-map";
import { FoundryWordWhisperMotif } from "./library/motifs/foundry-word-whisper";
import { TornVeilLightMotif } from "./library/motifs/torn-veil-light";
import { WaterCausticsAnchorMotif } from "./library/motifs/water-caustics-anchor";
import { LivingVineBranchesMotif } from "./library/motifs/living-vine-branches";
import { ArchitecturalBlueprintMotif } from "./library/motifs/architectural-blueprint";
import { StainedGlassRefractionMotif } from "./library/motifs/stained-glass-refraction";
import { ConstellationPromiseMotif } from "./library/motifs/constellation-promise";
import { SeriesIntroBumper } from "./library/stages/SeriesIntroBumper";
import { WorshipLyricPlate, type WorshipPlateVariant } from "./library/stages/WorshipLyricPlate";
import { SoundwaveVoiceMotif } from "./library/motifs/soundwave-voice";
import { VisionChartsMotif } from "./library/motifs/vision-charts";
import { KidsDioramaStage } from "./library/stages/KidsDioramaStage";
import { VerticalReel, SAMPLE_REEL_CAPTIONS, type VerticalReelProps } from "./reels/VerticalReel";
import { AnthologyFolder } from "./anthology/AnthologyFolder";
import {
  S01_AdventHeroFoil,
  S02_AdventTornContrast,
  S03_AdventStarEmblem,
  S04_AdventScriptureSpotlight,
  S05_AdventWreathPeace,
  S06_AdventPromiseBridge,
} from "./samples/AdventSamples";
import { ADVENT_TYPE_10_VARIATIONS } from "./samples/AdventTypeVariations";
import { ADVENT_TYPE_5_COMPLEX } from "./samples/AdventTypeComplexVariations";
import { ADVENT_HOPE_10_VARIATIONS } from "./samples/AdventHopeVariations";
import { ADVENT_HOPE_5_HEROES } from "./samples/AdventHopeComplexHeroes";
import {
  ADVENT_HOPE_WORSHIP_BGS,
  WORSHIP_BG_FRAMES,
} from "./library/stages/AdventHopeWorshipBackgrounds";
import {
  ADVENT_BUMPER_FRAMES,
  AdventSeriesBumper90s,
  AdventSeriesBumperSchema,
} from "./bespoke/AdventSeriesBumper90s";
import {
  S07_CinemaAnamorphicTitle,
  S08_SacredManuscriptDropCap,
  S09_KineticBigStat,
  S10_GlassLightQuote,
  S11_ThreePointBuild,
} from "./samples/StudioSamplesA";
import {
  S12_WoodcutBotanicalStatement,
  S13_EditorialPhotoStory,
  S14_ReflectivePrayerAtmosphere,
  S15_ModernQRNextStep,
} from "./samples/StudioSamplesB";
import {
  S16_WaterCausticsBaptism,
  S17_CathedralRoseStainedGlass,
  S18_BlueprintChronicleTimeline,
  S19_GreekWordStudyLexicon,
  S20_KintsugiGoldVeins,
} from "./samples/StudioSamplesC";
import {
  S21_CelestialAstrolabePsalms,
  S22_LiquidMarbleSermonSeries,
  S23_SplitParadoxKinetic,
  S24_TopographicMountainAscent,
  S25_SundayCountdownBroadcast,
} from "./samples/StudioSamplesD";
import {
  X01_AdventFourSundaysJourney,
  X02_RaymarchedSacredCross,
  X03_LivingConstellationPromise,
  X04_LiquidGoldKintsugi,
  X05_ProceduralGrowingVine,
} from "./complex/ComplexA";
import {
  X06_StainedGlassCathedral,
  X07_LivingWaterBaptism,
  X08_KineticSermonBumper,
  X09_ParallaxRedemptiveTimeline,
  X10_IlluminatedPsalm23Scroll,
} from "./complex/ComplexB";
import {
  P01_PhotoBethlehemLantern,
  P02_PhotoEmptyTombDawn,
  P03_PhotoScholarDesk,
} from "./samples/PhotorealisticSamples";
import { CinemagraphLoop, CinemagraphLoopSchema } from "./layouts/CinemagraphLoop";
import { ImpactStoryFilm, ImpactStorySchema, type ImpactStoryProps } from "./templates/ImpactStoryFilm";
import {
  NarrativeMicroFilm,
  MicroFilmSchema,
  computeMicroFilmDuration,
  type MicroFilmProps,
} from "./templates/NarrativeMicroFilm";
import {
  DEFAULT_EXEGESIS_PROPS,
  LiturgicalReaderSchema,
  LiturgicalReaderStage,
  PassageAnnotator,
  PassageAnnotatorSchema,
} from "./library/stages/VisualExegesisStage";
import { PosterSpecSchema, UniversalPoster } from "./design/PosterLayouts";
import { CarouselPanorama, CarouselPanoramaSchema } from "./design/CarouselPanorama";
import { MockupStage, MockupStageSchema } from "./design/MockupStage";
import visionImpactSample from "../decks/vision-impact-sample.json";
import psalm23MicroFilmSample from "../decks/psalm23-microfilm-sample.json";

const PHOTO_FRAMES = 450; // 15s @ 30fps

export const PHOTO_SAMPLES: { id: string; comp: React.FC }[] = [
  { id: "P01-Photo-Bethlehem-Lantern", comp: P01_PhotoBethlehemLantern },
  { id: "P02-Photo-Empty-Tomb-Dawn", comp: P02_PhotoEmptyTombDawn },
  { id: "P03-Photo-Scholar-Desk", comp: P03_PhotoScholarDesk },
];

const COMPLEX_FRAMES = 900; // Full 30s @ 30fps

export const COMPLEX_SAMPLES: { id: string; comp: React.FC }[] = [
  { id: "X01-Advent-Four-Sundays-Journey", comp: X01_AdventFourSundaysJourney },
  { id: "X02-Raymarched-Sacred-Cross", comp: X02_RaymarchedSacredCross },
  { id: "X03-Living-Constellation-Promise", comp: X03_LivingConstellationPromise },
  { id: "X04-Liquid-Gold-Kintsugi", comp: X04_LiquidGoldKintsugi },
  { id: "X05-Procedural-Growing-Vine", comp: X05_ProceduralGrowingVine },
  { id: "X06-Stained-Glass-Cathedral", comp: X06_StainedGlassCathedral },
  { id: "X07-Living-Water-Baptism", comp: X07_LivingWaterBaptism },
  { id: "X08-Kinetic-Sermon-Bumper", comp: X08_KineticSermonBumper },
  { id: "X09-Parallax-Redemptive-Timeline", comp: X09_ParallaxRedemptiveTimeline },
  { id: "X10-Illuminated-Psalm23-Scroll", comp: X10_IlluminatedPsalm23Scroll },
];

export const ULTIMATE_MOTIFS: { id: string; comp: React.FC<{ showGuides?: boolean }> }[] = [
  { id: "U01-Cosmic-Spark-To-Universe", comp: CosmicSparkMotif },
  { id: "U02-Neural-Pathways-Brain", comp: NeuralPathwaysMotif },
  { id: "U03-Biblical-Map-Mediterranean", comp: BiblicalMapMotif },
  { id: "U04-Foundry-Subtle-Word-Motion", comp: FoundryWordWhisperMotif },
];

export const WAVE2_MOTIFS: { id: string; comp: React.FC<{ showGuides?: boolean }> }[] = [
  { id: "W2-01-Torn-Veil-Light", comp: TornVeilLightMotif },
  { id: "W2-02-Water-Caustics-Anchor", comp: WaterCausticsAnchorMotif },
  { id: "W2-03-Living-Vine-Branches", comp: LivingVineBranchesMotif },
  { id: "W2-04-Architectural-Blueprint", comp: ArchitecturalBlueprintMotif },
  { id: "W2-05-Stained-Glass-Refraction", comp: StainedGlassRefractionMotif },
  { id: "W2-06-Constellation-Promise", comp: ConstellationPromiseMotif },
];

export const WAVE1_STUDY_SLIDES: SlideSpec[] = [
  {
    id: "W1-01-Greek-Word-Study",
    layout: "greek-hebrew-word-study",
    theme: "illuminated-codex",
    tone: "primary",
    motion: "reverent",
    emblem: "none",
    showGuides: false,
    kicker: "GREEK WORD STUDY · ROMANS 12:2",
    originalLanguage: "greek",
    originalWord: "μεταμορφόω",
    transliteration: "metamorphoō",
    phonetic: "met-ah-mor-FOH-oh",
    body: "To be changed from the inside out into an altogether different form — the same word used for Christ's transfiguration.",
    reference: "Romans 12:2 (ESV)",
  },
  {
    id: "W1-02-Hebrew-Word-Study",
    layout: "greek-hebrew-word-study",
    theme: "advent-2026",
    tone: "primary",
    motion: "reverent",
    emblem: "none",
    showGuides: false,
    kicker: "HEBREW WORD STUDY · ISAIAH 9:6",
    originalLanguage: "hebrew",
    originalWord: "שָׁלוֹם",
    transliteration: "shālōm",
    phonetic: "shah-LOHM",
    body: "Not merely the absence of conflict, but the restoration of wholeness, harmony, and flourishing under God's reign.",
    reference: "Isaiah 9:6 (ESV)",
  },
  {
    id: "W1-03-Romans-Overview",
    layout: "book-chapter-overview",
    theme: "cinema-hebrews",
    tone: "primary",
    motion: "editorial",
    emblem: "none",
    showGuides: false,
    kicker: "SERIES MAP · WHERE WE ARE IN ROMANS",
    bookName: "The Letter to the Romans",
    bookSections: [
      { range: "CH. 1–4", title: "Righteousness Revealed" },
      { range: "CH. 5–8", title: "Life in the Spirit", active: true },
      { range: "CH. 9–11", title: "Covenant Mercy" },
      { range: "CH. 12–16", title: "Living Sacrifices" },
    ],
    body: "Today: Romans 8:1–17 — No condemnation, and adoption as sons and daughters.",
  },
];

export const WORSHIP_PLATES: { id: string; variant: WorshipPlateVariant }[] = [
  { id: "WORSHIP-01-Water-Caustics", variant: "water-caustics" },
  { id: "WORSHIP-02-Stained-Glass", variant: "stained-glass" },
  { id: "WORSHIP-03-Aurora-Silk", variant: "aurora-silk" },
];

export const ADVENT_SAMPLES: { id: string; comp: React.FC }[] = [
  { id: "S01-Advent-Hero-Foil", comp: S01_AdventHeroFoil },
  { id: "S02-Advent-Torn-Contrast", comp: S02_AdventTornContrast },
  { id: "S03-Advent-Star-Emblem", comp: S03_AdventStarEmblem },
  { id: "S04-Advent-Scripture-Spotlight", comp: S04_AdventScriptureSpotlight },
  { id: "S05-Advent-Wreath-Peace", comp: S05_AdventWreathPeace },
  { id: "S06-Advent-Promise-Bridge", comp: S06_AdventPromiseBridge },
];

export const STUDIO_SAMPLES: { id: string; comp: React.FC }[] = [
  { id: "S07-Cinema-Anamorphic-Title", comp: S07_CinemaAnamorphicTitle },
  { id: "S08-Sacred-Manuscript-DropCap", comp: S08_SacredManuscriptDropCap },
  { id: "S09-Kinetic-Big-Stat", comp: S09_KineticBigStat },
  { id: "S10-Glass-Light-Quote", comp: S10_GlassLightQuote },
  { id: "S11-Three-Point-Build", comp: S11_ThreePointBuild },
  { id: "S12-Woodcut-Botanical-Statement", comp: S12_WoodcutBotanicalStatement },
  { id: "S13-Editorial-Photo-Story", comp: S13_EditorialPhotoStory },
  { id: "S14-Reflective-Prayer-Atmosphere", comp: S14_ReflectivePrayerAtmosphere },
  { id: "S15-Modern-QR-Next-Step", comp: S15_ModernQRNextStep },
  { id: "S16-Water-Caustics-Baptism", comp: S16_WaterCausticsBaptism },
  { id: "S17-Cathedral-Rose-StainedGlass", comp: S17_CathedralRoseStainedGlass },
  { id: "S18-Blueprint-Chronicle-Timeline", comp: S18_BlueprintChronicleTimeline },
  { id: "S19-Greek-Word-Study-Lexicon", comp: S19_GreekWordStudyLexicon },
  { id: "S20-Kintsugi-Gold-Veins", comp: S20_KintsugiGoldVeins },
  { id: "S21-Celestial-Astrolabe-Psalms", comp: S21_CelestialAstrolabePsalms },
  { id: "S22-Liquid-Marble-SermonSeries", comp: S22_LiquidMarbleSermonSeries },
  { id: "S23-Split-Paradox-Kinetic", comp: S23_SplitParadoxKinetic },
  { id: "S24-Topographic-Mountain-Ascent", comp: S24_TopographicMountainAscent },
  { id: "S25-Sunday-Countdown-Broadcast", comp: S25_SundayCountdownBroadcast },
];

const WallSlideComp: React.FC<SlideSpec> = (props) => (
  <SlideRenderer slide={props} defaultTheme={ACTIVE_DECK.defaultTheme} />
);

const LowerThirdComp: React.FC<SlideSpec> = (props) => (
  <LivestreamLowerThird slide={props} defaultTheme={ACTIVE_DECK.defaultTheme} />
);

const SocialCardComp: React.FC<SlideSpec> = (props) => (
  <SocialQuoteCard slide={props} defaultTheme={ACTIVE_DECK.defaultTheme} />
);

export const RemotionRoot: React.FC = () => (
  <>
    {/* Setup aid: test pattern for the real screen (`npm run screen:test`) */}
    <Composition id="SCREEN-TEST" component={ScreenTest} durationInFrames={FPS * 10} fps={FPS} width={RENDER_TARGETS.wall.width} height={RENDER_TARGETS.wall.height} />

    {/* Showcase: six Blender films and five slide animations (src/showcase) */}
    <ShowcaseFolders />

    {/* 1:30 (2,700f @ 30fps) Symphonic Advent Series Bumper ("O Come, O Come, Emmanuel") */}
    <Folder name="00-Advent-Series-Bumper-1m30s">
      <Composition
        id="ADVENT-SERIES-BUMPER-90S"
        component={AdventSeriesBumper90s}
        schema={AdventSeriesBumperSchema}
        defaultProps={AdventSeriesBumperSchema.parse({})}
        durationInFrames={ADVENT_BUMPER_FRAMES}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
    </Folder>

    {/* Active Sunday Deck via Static Barrel (`src/activeDeck.ts`) */}
    <Folder name="00-Active-Sunday-Deck">
      {ACTIVE_DECK.slides.map((slide) => (
        <Composition
          key={slide.id}
          id={slide.id}
          component={WallSlideComp}
          schema={SlideSpecSchema}
          defaultProps={{ ...slide, theme: slide.theme ?? ACTIVE_DECK.defaultTheme }}
          durationInFrames={ACTIVE_DECK.durationFrames}
          fps={FPS}
          width={RENDER_TARGETS.wall.width}
          height={RENDER_TARGETS.wall.height}
        />
      ))}
    </Folder>

    {/* 6 On-Theme Seamless 30s Worship Backgrounds ("Advent-Hope" Burnt-Orange, Cream & Gold) */}
    <Folder name="00A2-Advent-Hope-Worship-Backgrounds-6">
      {ADVENT_HOPE_WORSHIP_BGS.map(({ id, comp, schema }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          schema={schema}
          defaultProps={schema.parse({})}
          durationInFrames={WORSHIP_BG_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* 15 Brand-New Variations Locked to Last Week's Burnt-Orange & Cream "Advent-Hope" Theme */}
    <Folder name="00A-Advent-Hope-Theme-15-New">
      {[...ADVENT_HOPE_10_VARIATIONS, ...ADVENT_HOPE_5_HEROES].map(({ id, comp, schema }) => (
        <Composition
          key={id}
          id={id}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          component={comp as React.FC<any>}
          schema={schema}
          defaultProps={schema.parse({})}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* 15 Custom "Advent-Type" Series Slide Variations (10 Core + 5 Multi-Engine Hero Showstoppers) */}
    <Folder name="00B-Advent-Type-15-Variations">
      {[...ADVENT_TYPE_10_VARIATIONS, ...ADVENT_TYPE_5_COMPLEX].map(({ id, comp, schema }) => (
        <Composition
          key={id}
          id={id}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          component={comp as React.FC<any>}
          schema={schema}
          defaultProps={schema.parse({})}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* Ultimate Signature Hero Motifs (Cosmic, Neural Brain, D3 Map, Foundry Whisper) */}
    <Folder name="01-Ultimate-Signature-Motifs">
      {ULTIMATE_MOTIFS.map(({ id, comp }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          defaultProps={{ showGuides: false }}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* Multi-Target Exports (Dynamic across ALL eligible slides in ACTIVE_DECK!) */}
    <Folder name="02-Multi-Target-Outputs">
      {ACTIVE_DECK.slides
        .filter((slide) => {
          if (slide.targets) return slide.targets.includes("livestream");
          return !extractSlideSummary(slide).suppressLowerThird;
        })
        .map((slide) => (
          <Composition
            key={`LT-${slide.id}`}
            id={`LT-${slide.id}`}
            component={LowerThirdComp}
            schema={SlideSpecSchema}
            defaultProps={{ ...slide, theme: slide.theme ?? ACTIVE_DECK.defaultTheme }}
            durationInFrames={180}
            fps={FPS}
            width={RENDER_TARGETS.livestream.width}
            height={RENDER_TARGETS.livestream.height}
          />
        ))}
      {ACTIVE_DECK.slides
        .filter((slide) => {
          if (slide.targets) return slide.targets.includes("social");
          return extractSlideSummary(slide).socialEligible;
        })
        .map((slide) => (
          <Composition
            key={`SOCIAL-${slide.id}`}
            id={`SOCIAL-${slide.id}`}
            component={SocialCardComp}
            schema={SlideSpecSchema}
            defaultProps={{ ...slide, theme: slide.theme ?? ACTIVE_DECK.defaultTheme }}
            durationInFrames={180}
            fps={FPS}
            width={RENDER_TARGETS.social.width}
            height={RENDER_TARGETS.social.height}
          />
        ))}
      {(CHURCH_CONFIG.extraScreens ?? []).flatMap((screen) =>
        ACTIVE_DECK.slides.map((slide) => (
          <Composition
            key={`SCREEN-${screen.id}-${slide.id}`}
            id={`SCREEN-${screen.id}-${slide.id}`}
            component={WallSlideComp}
            schema={SlideSpecSchema}
            defaultProps={{ ...slide, theme: slide.theme ?? ACTIVE_DECK.defaultTheme }}
            durationInFrames={ACTIVE_DECK.durationFrames}
            fps={screen.fps || FPS}
            width={screen.width}
            height={screen.height}
          />
        ))
      )}
    </Folder>

    {/* Proven 15-Sample Reference Showcase & Wave 1-2 Libraries (shown in "all" mode) */}
    {CHURCH_CONFIG.studioMode === "all" && (
      <>
    <Folder name="03-Advent-Reimagined">
      {ADVENT_SAMPLES.map(({ id, comp }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>
    <Folder name="04-Multi-Series-Showcase">
      {STUDIO_SAMPLES.map(({ id, comp }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* Wave 1: Biblical Original-Language & Book Overview Layouts */}
    <Folder name="05-Wave1-Study-Layouts">
      {WAVE1_STUDY_SLIDES.map((slide) => (
        <Composition
          key={slide.id}
          id={slide.id}
          component={WallSlideComp}
          schema={SlideSpecSchema}
          defaultProps={slide}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* Wave 2A: 6 Core Biblical Shader & SVG Motifs */}
    <Folder name="06-Wave2-Biblical-Motifs">
      {WAVE2_MOTIFS.map(({ id, comp }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          defaultProps={{ showGuides: false }}
          durationInFrames={SAMPLE_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* Wave 2B: 15s Series Intro Bumper & Seamless Worship Lyric Plates */}
    <Folder name="07-Bumpers-And-Worship-Plates">
      <Composition
        id="BUMPER-Light-In-Darkness-15s"
        component={SeriesIntroBumper}
        defaultProps={{
          seriesKicker: "WINTER SERIES · GOSPEL OF JOHN",
          seriesTitle: "Light in the Darkness",
          seriesSubtitle:
            "The light shines in the darkness, and the darkness has not overcome it.",
          metal: "gold",
          showGuides: false,
        }}
        durationInFrames={450}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
      {WORSHIP_PLATES.map(({ id, variant }) => (
        <Composition
          key={id}
          id={id}
          component={WorshipLyricPlate}
          defaultProps={{ variant, lumaCap: 0.2 }}
          durationInFrames={300}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* Wave 3: Audio-Synced Vertical Reels, Soundwave Voice & Vision Sunday D3 Charts */}
    <Folder name="08-Wave3-Audio-Reels-And-Data">
      <Composition
        id="REEL-01-Editorial-Sample"
        component={VerticalReel}
        defaultProps={{
          seriesKicker: "ADVENT 2026 · WEEK 2",
          headline: "The Presence of Peace",
          speaker: "Pastor Sam",
          scriptureRef: "ISAIAH 9:6 · ESV",
          captions: SAMPLE_REEL_CAPTIONS,
        }}
        calculateMetadata={({ props }: { props: VerticalReelProps }) => {
          const caps = props.captions ?? SAMPLE_REEL_CAPTIONS;
          const lastEndMs = caps.length > 0 ? caps[caps.length - 1].endMs : 6000;
          return {
            durationInFrames: Math.max(90, Math.ceil(((lastEndMs + 250) / 1000) * FPS)),
          };
        }}
        durationInFrames={180}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="W3-01-Soundwave-Voice"
        component={SoundwaveVoiceMotif}
        defaultProps={{ showGuides: false }}
        durationInFrames={SAMPLE_FRAMES}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
      <Composition
        id="W3-02-Vision-Charts"
        component={VisionChartsMotif}
        defaultProps={{ showGuides: false }}
        durationInFrames={SAMPLE_FRAMES}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
      <Composition
        id="KIDS-01-Diorama-Sample"
        component={KidsDioramaStage}
        defaultProps={{ showGuides: false }}
        durationInFrames={SAMPLE_FRAMES}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
    </Folder>

    {/* 50-Design Creative Anthology & Capability Stress-Test Showcase */}
    <AnthologyFolder />
      </>
    )}

    {/* 10 Complex 30-Second (900f) Multi-Act Showcase Pieces */}
    {CHURCH_CONFIG.studioMode !== "sunday" && (
    <Folder name="09-Complex-30s-Showcase">
      {COMPLEX_SAMPLES.map(({ id, comp }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          durationInFrames={COMPLEX_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>
    )}

    {/* Photorealistic 2.5D Cinema Plates (Setup #3) */}
    <Folder name="10-Photorealistic-Plates">
      {PHOTO_SAMPLES.map(({ id, comp }) => (
        <Composition
          key={id}
          id={id}
          component={comp}
          durationInFrames={PHOTO_FRAMES}
          fps={FPS}
          width={WALL_W}
          height={WALL_H}
        />
      ))}
    </Folder>

    {/* V5.1: Reusable Zero-Jump Cinemagraph Loop Engine & Vision Sunday Impact Film */}
    <Folder name="11-V51-Loops-And-Impact-Templates">
      <Composition
        id="V51-Cinemagraph-Loop"
        component={CinemagraphLoop}
        schema={CinemagraphLoopSchema}
        defaultProps={{
          mediaSrc: "plates/bethlehem-lantern.jpg",
          preset: "christmas",
          intensity: "lively",
          darkBg: true,
        }}
        durationInFrames={900}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="V51-Impact-Story-Demo-30s"
        component={ImpactStoryFilm}
        schema={ImpactStorySchema}
        defaultProps={visionImpactSample as ImpactStoryProps}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(
            90,
            props.beats.reduce((sum, b) => sum + (b.durationFrames ?? 180), 0)
          ),
        })}
        durationInFrames={900}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </Folder>

    {/* V6: Cinematic Micro-Films, 2D IK Puppet Characters, 3D Colonnade, & Visual Exegesis */}
    <Folder name="12-V6-Cinema-Exegesis-And-Characters">
      <Composition
        id="V6-01-MicroFilm-Psalm23-30s"
        component={NarrativeMicroFilm}
        schema={MicroFilmSchema}
        defaultProps={psalm23MicroFilmSample as MicroFilmProps}
        calculateMetadata={({ props }) => ({
          durationInFrames: computeMicroFilmDuration(props),
        })}
        durationInFrames={900}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
      <Composition
        id="V6-02-Exegesis-Isaiah53-Chiasm"
        component={PassageAnnotator}
        schema={PassageAnnotatorSchema}
        defaultProps={DEFAULT_EXEGESIS_PROPS}
        durationInFrames={SAMPLE_FRAMES}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
      <Composition
        id="V6-03-Liturgical-Apostles-Creed"
        component={LiturgicalReaderStage}
        schema={LiturgicalReaderSchema}
        defaultProps={{
          kicker: "CONGREGATIONAL CONFESSION · APOSTLES' CREED",
          title: "We Believe",
          showGuides: false,
          stanzas: [
            { speaker: "leader", text: "Christian, in whom do we place our trust?" },
            {
              speaker: "all",
              text: "I believe in God, the Father almighty, creator of heaven and earth.",
            },
            { speaker: "leader", text: "And in Jesus Christ, His only Son, our Lord—" },
            {
              speaker: "all",
              text: "Who suffered under Pontius Pilate, was crucified, died, and was buried; on the third day He rose again.",
            },
          ],
        }}
        durationInFrames={SAMPLE_FRAMES}
        fps={FPS}
        width={WALL_W}
        height={WALL_H}
      />
    </Folder>

    {/* V7: Universal Graphic Design Engine (Swiss Grids, OKLCH/APCA, Riso/Halftone, Panoramas & 3D Mockups) */}
    <Folder name="13-V7-Universal-Graphic-Design-Engine">
      <Composition
        id="V7-01-Universal-Poster"
        component={UniversalPoster}
        schema={PosterSpecSchema}
        defaultProps={PosterSpecSchema.parse({
          archetype: "swiss-exhibition",
          brand: "swiss-atelier",
          surfaceEffect: "halftone",
          showGridHairlines: true,
        })}
        durationInFrames={150}
        fps={FPS}
        width={1500}
        height={2100}
      />
      <Composition
        id="V7-02-Carousel-Panorama"
        component={CarouselPanorama}
        schema={CarouselPanoramaSchema}
        defaultProps={CarouselPanoramaSchema.parse({
          brand: "swiss-atelier",
          surfaceEffect: "duotone",
        })}
        durationInFrames={150}
        fps={FPS}
        width={4320}
        height={1350}
      />
      <Composition
        id="V7-03-Bento-Product-Launch"
        component={UniversalPoster}
        schema={PosterSpecSchema}
        defaultProps={PosterSpecSchema.parse({
          archetype: "bento-launch",
          brand: "linear-tech",
          kicker: "RELEASE 7.0 · SPATIAL ENGINE",
          headline: "Design At Speed",
          subheadline:
            "Perceptual OKLCH color science, Swiss modular grids, 300-DPI prepress print, and hardware WebGL2 surfaces.",
        })}
        durationInFrames={150}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="V7-04-Risograph-Zine-Cover"
        component={UniversalPoster}
        schema={PosterSpecSchema}
        defaultProps={PosterSpecSchema.parse({
          archetype: "risograph-zine",
          brand: "risograph-zine",
          headline: "Tactile Ink & Form",
          subheadline: "Two-drum soy ink separation with intentional plate misregistration on warm cotton stock.",
          issueBadge: "№14",
          imageSrc: "plates/cave-dawn.jpg",
        })}
        durationInFrames={150}
        fps={FPS}
        width={1200}
        height={1600}
      />
      <Composition
        id="V7-05-Mockup-Hardcover-Book"
        component={MockupStage}
        schema={MockupStageSchema}
        defaultProps={{
          mockup: "hardcover-book",
          artSrc: "plates/bethlehem-lantern.jpg",
          spineColor: "#8c3116",
          studioBg: "#151413",
          captionKicker: "3D PHYSICAL MOCKUP · CLOTH HARDCOVER",
          captionTitle: "Monograph & Study Edition",
        }}
        durationInFrames={180}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="V7-06-Mockup-Sanctuary-Stage"
        component={MockupStage}
        schema={MockupStageSchema}
        defaultProps={{
          mockup: "sanctuary-stage",
          artSrc: "plates/bethlehem-lantern.jpg",
          spineColor: "#241c16",
          studioBg: "#0a0908",
          captionKicker: "ARCHITECTURAL SCALE PREVIEW · 19:7 LED WALL",
          captionTitle: "In-Room Sightline Simulation",
        }}
        durationInFrames={180}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </Folder>
  </>
);
