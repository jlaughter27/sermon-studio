---
name: series-planner
description: Plan a whole sermon series before week one. Pick one governing world that can carry four to eight weeks, decide how it changes each week, set the series look and motion style, and write the series bible every weekly build starts from. Use when a pastor starts a new series, shares a series outline or a list of upcoming titles, or asks to plan slides ahead.
---

# Plan the series before week one

A custom set is strongest when the whole series is one idea. The Advent "No More Dividing Walls" set worked because the wall was a world that could build, tear and clear. This skill does that thinking once, for every week together, so each Sunday's build starts from a plan instead of a blank page. The weekly builds still dream (`custom-sermon-build`); they dream inside a world chosen on purpose.

## 1. Gather

Ask for, or find in what the pastor shared:
- the series title, the big idea, and the dates;
- each week's title and passage (a working title is enough);
- the season or occasion (Advent, Lent, summer, a vision series), and anything already promised (a graphic on the website, a bumper, a colour);
- whether last series' look should carry on or the room should feel a change.

Run `npm run retro:show` and read what this church loved and never wants again.

## 2. Dream three worlds

Read every passage, and the outline if there is one. Then pitch three different governing worlds. A world is a material, place or motif that can change: a building going up, a road, a river from source to sea, a garden through the seasons, a table being set, a city being rebuilt, light moving through a day.

For each world, write:
- one sentence on why it fits this series;
- its arc: what state it is in each week, and how the last week pays it off;
- one picture from the middle of the series, to prove it can carry an ordinary week, not only the opening.

Prefer the world that can change the most and still be recognised. Avoid worlds that only decorate (generic light rays, doves, crosses at sunset, bokeh) unless the series is genuinely about that thing. Show the three and let the pastor choose, or combine.

## 3. Write the series bible

Copy `manuscripts/SERIES-BIBLE-TEMPLATE.md` to `manuscripts/series/<series-slug>.md` and fill it in:
- the weeks, and the arc table (state of the motif, provisional governing image, callbacks);
- the look: palette with a meaning for each colour, materials, type, what lives in the wings;
- the motion style: one signature easing, three durations, one entrance pattern, one main direction, and two or three kinds of cut (`motion-direction`, "A motion style for each series").

Ideas that were pitched and set aside go in the bible, so later weeks do not drift back to them.

## 4. Make the series theme

1. Build week one as usual (`custom-sermon-build`). Design its `src/bespoke/<week-one>/theme.tsx` from the bible.
2. Move that file to `src/bespoke/series-<series-slug>/theme.tsx`, the shared series theme. Do not add an `index.ts` to this folder: it holds no scenes.
3. Replace week one's `theme.tsx` with one line:

   ```ts
   export * from "../series-<series-slug>/theme";
   ```

4. Every later week: after `npm run scene:new`, replace the new starter `theme.tsx` with the same line.
5. Change the look only in the series theme, so every week stays in step.

Record the series in `studio-memory/concept-ledger.json` under `lockedSeriesTheme`. Give its `id`, the bible path, the theme path and the week titles, and keep any fields already there.

## 5. Series pieces

Offer, and make only what the pastor ticks in the bible:
- a series bumper or title clip;
- textless worship backgrounds with a dark centre (`WorshipLyricPlate`, `studio-toolbox`);
- a background loop from the forge, chosen or written to fit the world (`npm run forge:list`);
- the social look, so week kit graphics match (`sermon-week-kit`).

## 6. Check it on every screen

Check every screen in `church.config.json` (`extraScreens`). Use the screen test, plus one week-one slide on each screen.

## Each week after

- Start the week's design brief from the bible's row for that week. The manuscript may overrule the provisional image when it argues for something better. Write the change back into the bible.
- Look for the callback the bible planned, and for the one it did not: something from an earlier week returning changed.
- After the last week, ask whether the arc paid off, and note it in the retro (`sunday-retro`).
