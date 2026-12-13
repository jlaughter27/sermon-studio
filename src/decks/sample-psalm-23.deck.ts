import { DeckSpecSchema, type DeckSpec } from "../core/schema";

/**
 * Built by `npm run deck:from-manuscript` from manuscripts/sample-psalm-23.plan.md.
 * Change the words in the plan and rebuild, rather than editing this file by hand.
 */
export const samplePsalm23Deck: DeckSpec = DeckSpecSchema.parse({
  "deckId": "sample-psalm-23",
  "seriesTitle": "Psalms",
  "weekTitle": "The Shepherd Who Stays",
  "defaultTheme": "advent-2026",
  "defaultMotion": "editorial",
  "durationFrames": 300,
  "slides": [
    {
      "id": "SP2-01-Title",
      "layout": "kit-title",
      "headline": "The Shepherd Who Stays",
      "kicker": "Psalm 23",
      "script": "Shepherd",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-02-You-are-not-managing-your",
      "layout": "kit-statement",
      "body": "You are not *managing* your life alone. You are being *led.*",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-03-Psalm-23-1-a",
      "layout": "kit-scripture",
      "body": "The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.",
      "reference": "Psalm 23:1–2 KJV",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-04-Psalm-23-3-b",
      "layout": "kit-scripture",
      "body": "He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.",
      "reference": "Psalm 23:3 KJV",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-05-Who-has-been-leading-you-t",
      "layout": "kit-question",
      "body": "Who has been leading you this week?",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-06-Psalm-23-4",
      "layout": "kit-scripture",
      "body": "Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.",
      "reference": "Psalm 23:4 KJV",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-07-The-valley-is-not-where-th",
      "layout": "kit-statement",
      "body": "The valley is not where the Shepherd *loses* you. It is where you learn He is *with you.*",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-08-Charles-Spurgeon-quote",
      "layout": "kit-quote",
      "body": "“The sweetest word of the whole is that monosyllable, ‘My.’”",
      "author": "Charles Spurgeon",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-09-John-10-11",
      "layout": "kit-scripture",
      "body": "I am the good shepherd: the good shepherd giveth his life for the sheep.",
      "reference": "John 10:11 KJV",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-10-A-hired-hand-vs-The-Shephe",
      "layout": "kit-contrast",
      "leftTitle": "A hired hand",
      "leftScript": "runs when the wolf comes",
      "rightTitle": "The Shepherd",
      "rightScript": "stays",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-11-Psalm-23-5-a",
      "layout": "kit-scripture",
      "body": "Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.",
      "reference": "Psalm 23:5 KJV",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-12-Psalm-23-6-b",
      "layout": "kit-scripture",
      "body": "Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.",
      "reference": "Psalm 23:6 KJV",
      "kitVariant": "forest"
    },
    {
      "id": "SP2-13-This-week",
      "layout": "kit-points",
      "kicker": "This week",
      "points": [
        {
          "num": "1",
          "title": "Listen",
          "body": "for His voice first"
        },
        {
          "num": "2",
          "title": "Follow",
          "body": "one step at a time"
        },
        {
          "num": "3",
          "title": "Rest",
          "body": "at the table He has set"
        }
      ],
      "kitVariant": "forest"
    },
    {
      "id": "SP2-14-Goodness-and-mercy-are-not",
      "layout": "kit-statement",
      "body": "Goodness and mercy are not ahead of you to chase. They are *behind you,* following.",
      "kitVariant": "forest"
    }
  ]
});
