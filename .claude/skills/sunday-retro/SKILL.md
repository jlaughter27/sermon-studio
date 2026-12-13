---
name: sunday-retro
description: After a Sunday, ask the pastor what landed and what missed, and save it where every future build reads it, so the studio learns this church's taste. Use when the pastor mentions how Sunday went, comments on last week's slides, or starts a new week's build and no retro was saved for last week.
---

# Sunday retro

The studio gets better only if it remembers what this church loved and what it never wants again. This takes two minutes after a Sunday.

## When

- The pastor mentions how Sunday went, or comments on last week's slides.
- A new week's build starts and `npm run retro:show` has nothing for last week's deck: ask first, briefly, before dreaming.

## Ask (one short message, all optional)

1. What landed? Which slide or moment worked in the room, and why?
2. What missed? Too small, too busy, too dark, too slow, unreadable from the back, off-message?
3. Anything to never do again?
4. Any slide worth keeping as an example of what good looks like here?

Use the pastor's own words. Do not soften or summarise their opinion into your taste.

## Save it

```bash
npm run retro:add -- --landed="…" --missed="…" --never="… | …" --keep=<slide id>,<slide id> --why="…"
```

- It works on the selected deck; add `--deck=<id>` for another.
- Each "never" note becomes a candidate rule in `studio-memory/taste.json`. When the same note comes up a second time, `retro:show` says so. Ask the pastor whether it should always apply, and only on a clear yes run `npm run retro:promote -- <rule-id>`.
- Kept slides save their held frame to `studio-memory/retro-frames/`, so later builds can see what good looked like.

## Use it

Every build reads `npm run retro:show` before dreaming (`custom-sermon-build`, `series-planner`). Treat:
- standing rules as rules;
- "things to avoid" as strong advice;
- kept slides as the bar to clear.

None of these are templates to copy: the governing image is still new each week.

## Privacy

The retro log and frames are this church's own. Share copies leave them out, and they reset the church's rules in `taste.json`.
