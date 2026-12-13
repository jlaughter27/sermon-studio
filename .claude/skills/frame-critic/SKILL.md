---
name: frame-critic
description: Independent critique of rendered slides before Sunday. It builds a critique packet (frames, measurements, brief), gets a fresh reviewer to answer a 12-point PASS/FAIL rubric citing the exact frame, and turns the findings into at most two rounds of changes. Also used to compare pitch frames for the three design directions. Use after a custom set is exported, or whenever the pastor asks "is this good?".
---

# Frame critic

A designer cannot see their own work fresh, and neither can you. This skill gets an honest second look, and makes it useful.

What the research says works (and what does not):
- **Measure geometry; judge taste.** Vision models are unreliable at telling whether shapes touch, overlap or align. Code measures sizes, overlaps, timing and flashes; the reviewer judges meaning, hierarchy and feel.
- **Use yes/no checks, not scores.** A PASS/FAIL checklist agrees with human judgment better than 1–10 ratings.
- **Use a fresh reviewer.** Models rate their own work higher. The reviewer must not be the agent that designed the set, and must not see your reasoning, only the brief.
- **Compare in pairs, twice.** When choosing between designs, show two at a time, then again in the opposite order. A judgment that flips with the order is a tie.
- **Stop after two rounds.** More rounds rarely help; better evidence does.

## 1. Build the packet

After `npm run export:sunday`:

```bash
npm run critique:packet
```

This writes `out/critique/<deck>/`:
- `REVIEW.md`: the rubric and the answer format;
- `journey.jpg`: every held frame in order;
- `back-row.png`: every held frame at one-eighth of the screen's width, for back-row legibility;
- `strips/`: first frame, 1 s, 2 s, 3 s and held, per slide;
- `measurements.json`: motion, flashes, cuts, sameness and text sizes;
- the brief and the plan.

Look at `journey.jpg` yourself first. Fix anything obvious before spending a review on it.

## 2. Get the review

Start a fresh agent (a new subagent with no history) and give it only this:

> Read `out/critique/<deck>/REVIEW.md` and follow it exactly. Look at every image it lists. Answer in the format it asks for.

Do not add your opinions, the design rationale, or what you hope it says. The brief in the folder is all the context it should have.

## 3. Act on it

- **P0** (unreadable, wrong words, flashing, broken): fix all of them.
- **P1** (clearly weakens the set): fix them unless the pastor decided otherwise.
- **P2 and P3:** use judgment; prefer the ones that strengthen the governing image.
- **"Where it could be braver":** consider it seriously. Timid is the commonest failure.
- **"Keep":** protect those moments while you change other things.

After the changes, run the checks again (`npm run deck:fit`, `npm run deck:lint`, export, `npm run qa:motion`). Then build a new packet and get **one** more review, from a new fresh agent. After that round, stop and hand over, and tell the pastor anything still open.

If the reviewer says something looks overlapped, cut off or misaligned, check it with a still at that frame (`npx remotion still src/index.ts <slide id> out/look.png --frame=<n>`) before changing anything. Its eyes can be wrong about geometry.

## Comparing the three directions (pitch frames)

When the brief pitches three governing images, show the pastor pictures, not paragraphs:

1. Build two or three versions of one key slide, usually the title or the turn:

```bash
npm run scene:new -- --slide=SP2-09 --variants=A,B,C
```

This writes `SP2-09@A.tsx`, `@B` and `@C`. Design each in a different direction.

2. Render them side by side:

```bash
npm run pitch:frames -- --slide=SP2-09
```

The result is `out/pitch/<deck>/SP2-09.jpg`, with a middle frame and the held frame of each version.

3. Optionally ask a fresh agent to compare the versions **in pairs, in both orders**, against the brief: which is truer to the sermon, which reads faster, which has the richer arc. Then show the pastor the sheet with your recommendation.

4. Keep the chosen one:

```bash
npm run pitch:choose -- --slide=SP2-09 --variant=B
```

That version becomes the slide's scene, and the others move to `src/bespoke/<deck>/pitch/` for reference.
