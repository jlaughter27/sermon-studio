# Sermon Studio — instructions for AI coding assistants

This folder turns a sermon manuscript into a custom set of animated slide clips for a church's screen. **Its purpose is context-born design, with creative liberty.** Each week, read the whole sermon, find the one image it keeps returning to, and design every slide as its own scene, so the image builds, turns and pays off as the sermon moves. Invent pictures the manuscript never describes, when they are true to each slide's meaning. Only the words and readability are fixed; the rest is yours to dream, with the pastor's approval of the direction. Plain template slides are only the fallback for a short week.

1. Run `npm run doctor`. It says whether the folder is ready and what the next step is.
2. If the church has not been set up, follow `docs/START-HERE.md` from the top: install check, gathering the extras (`docs/GET-THE-EXTRAS.md`: Fontshare typefaces, textures, video, plates, optional Blender), questions to ask the church, test pattern on the real screen, the sample message.
3. Every week, follow `.claude/skills/custom-sermon-build/SKILL.md`, after studying `docs/examples/ADVENT-PEACE-WALKTHROUGH.md`.
4. For bigger instruments (depth plates, symbol morphs, micro-films, characters, 3D, Blender loops, pitch frames, new series looks) see `.claude/skills/studio-toolbox/SKILL.md`. For motion with meaning, `.claude/skills/motion-direction/SKILL.md`. For an independent review, `npm run critique:packet` and `.claude/skills/frame-critic/SKILL.md`.
5. A new series: plan every week first with `.claude/skills/series-planner/SKILL.md`. After each Sunday: `.claude/skills/sunday-retro/SKILL.md` (and read `npm run retro:show` before every build).
6. After the slides are approved, offer the rest of the week (social graphics, small-group guide, devotional, notes, recap email) with `.claude/skills/sermon-week-kit/SKILL.md`.
7. The full working rules are in `CLAUDE.md`. Read it before changing or creating any deck or scene. It applies to every assistant, not only Claude.

Rules that are never broken:

- Scripture is shown word for word as it is in the manuscript. Never shorten it, never fetch it from the internet. Split long passages across slides.
- Keep the preacher's wording. Only spacing and curly quotation marks may change without asking.
- Never work around the text-size check. If text does not fit, split it.
- Custom scenes take their words from the slide plan (props) and draw them with `FitBlock`, so `npm run deck:fit` can confirm every word.
- Added accent lines are proposed in the design brief and approved by the preacher; they never replace the preacher's sentences.
- Nothing that costs money, and no new installs, without a clear yes from the person.
- `local-events/` and `public/local/` are private. Do not copy them anywhere.
