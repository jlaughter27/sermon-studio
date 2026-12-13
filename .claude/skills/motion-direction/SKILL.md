---
name: motion-direction
description: How motion should feel and what it should mean on sermon slides. Covers motion for each moment of a service (lament, proclamation, invitation, scripture, prayer), reading pace, choreography, one clip's exit feeding the next one's entrance when the booth cuts by hand, stillness before the turn, and a finished held frame. Use while designing custom scenes (custom-sermon-build) or when a set feels busy, timid or mechanical.
---

# Motion direction

The motion library (`src/core/motion.ts`, `CLAUDE.md` section 2A) makes movement physically believable: weight, speed limits, follow-through, rest. This skill is about what the movement should **do** and **mean**. The rule under everything: motion serves the words being read, and it always says something.

## Motion for the moment

Match the character of the motion to what the slide is doing in the service:

| Moment | Character | Typical moves |
|---|---|---|
| **Lament, confession** | slow, low, heavy, settling downward | sinking, closing in, dimming, a long settle with no bounce |
| **Proclamation, the turn** | decisive; weight, then stillness | one strong move (break, open, strike, rise), then nothing else moves |
| **Invitation, response** | opening, outward, generous | doors opening, paths extending, light spreading to the edges |
| **Scripture** | calm; the world responds, the words hold | the text arrives once and stays; the scene around it does one meaningful thing |
| **Question to the room** | a pause; space | very little motion, empty space that leaves room to think |
| **Celebration** | lift and rhythm | rising, gathering, a little overshoot on small labels (never on body text) |
| **Prayer, benediction** | stillness; light | the slowest motion in the set, often just light settling |

## Rules that make motion read well

1. **One focal move at a time.** If two things must move, stagger them by a beat (about 4–8 frames) and let one lead.
2. **Reveal in reading order:** the headline before the body, the body before the reference.
3. **Reading pace:** reveal at most about 3 words a second. Before the clip's motion ends, everything should have been readable for at least `words ÷ 2.5 + 1` seconds.
4. **Finish every beat by about 3 seconds**, and then hold. ProPresenter holds the last frame, so the held picture is most of what people see. It must be complete, balanced and still (multiply ambient motion by `m.rest`). `npm run qa:motion` reports this as "at rest".
5. **Weight comes from what a thing is,** not from taste: words never overshoot; small labels may snap; sheets and walls are heavy and slow (`m.move("text" | "label" | "card" | "sheet" | "wall")`).
6. **Distance sets duration.** A big shape crossing the frame takes longer than a word sliding a few pixels. The speed limit handles this when you pass `travelPx`.
7. **No linear entrances.** Things ease in and settle, like objects.
8. **Avoid:** fade-up as the default for everything, constant drifting, spinning, bouncing body text, endless parallax, camera shake, full-frame flashes, and motion that exists only to fill time.

## Across clips: exit feeds entrance

The booth cuts from one clip to the next by hand, so the "transition" is really the gap between one clip's held frame and the next clip's first frame. Design it:

- **When the story continues** (the wall keeps rising, the path keeps going), the next clip opens in exactly the state the last one held, then moves it on. The congregation sees one continuous build across cues.
- **When the sermon turns,** make the cut a deliberate contrast: different light, a different scale, something broken or opened. The turn should feel like an event, not a fade.
- **Stillness before the turn.** The slide just before the turn should be the calmest in the set, with almost no ambient motion, so the turn's movement lands with full weight.
- **Callbacks:** when an image from earlier returns changed, let it enter the way it left last time, so people recognise it.

`npm run qa:motion` lists brightness jumps across cuts and consecutive slides that look alike. Treat both as questions ("Is this deliberate?"), not errors.

## Craft from the wider motion world

Adapted for a play-once wall from two public guides: the LottieFiles motion-design skill (MIT) and HeyGen's HyperFrames motion doctrine (Apache-2.0).

1. **Words stay readable while they move.** Words slide, fade or wipe on. They never rotate, scale or blur in motion, and a count-up never passes its final number.
2. **Cause and effect share a frame.** A reaction starts on the exact frame its cause lands. Big things react a little later and more slowly than small ones. A big strike may get a small wind-up first.
3. **A pause inside the clip.** Leave 0.3–0.75 s of stillness between an action and its result (the stone lands, a beat, then the crack runs). The result lands harder.
4. **One main direction for the set.** Ordinary moves all go one way, and a change of direction always means something:
   - up: rising, a conclusion;
   - pushing in: going deeper;
   - pulling back: something bigger arriving.

   Consecutive slides never reverse direction without a visible cause.
5. **Keep the direction across a cut, zoom included.** If one clip's last move pushed in, the next clip's first move keeps pushing in. Never follow a pull-back with something growing from small.
6. **Paths carry meaning.**
   - From below reads as arriving or rising; from above as authority or descent; left to right as forward.
   - Long moves follow a gentle arc, unless the thing is mechanical.
7. **Distances on a big wall.**
   - Routine moves travel at most about 15% of the width.
   - Anything crossing more than a third of the wall needs a change of speed or direction along the way.
   - Durations run a little longer (about 1.2×) than they would on a small screen.
8. **Comfort on a huge, bright screen.**
   - No full-frame zooms, fast whole-scene pans, large spinning shapes or sudden reversals.
   - On dark grounds, make moves 10–20% smaller; bright shapes moving on dark hit harder.
9. **Stagger only what happens in sequence.** Things that belong together arrive together. Keep one staggered run under about 0.5 s, with no more than a third of the elements moving at once.
10. **Focus by dimming, not by moving.** While the main element acts, let the rest sit at about 40–60% brightness, without giving it its own motion.
11. **A motion style for each series.** Use one signature easing, three durations, one entrance pattern and two or three kinds of cut, repeated all series. Test it by asking whether it will still feel right on the tenth Sunday.
12. **Whole frames, fixed seeds.** Set holds and steps in whole frames, not seconds. Any hand-made irregularity comes from a fixed seed. Any change to a clip's first or last second means running `npm run qa:motion` again.

Not taken from those guides, on purpose: always-moving ambience, cutting mid-motion, voice-over timing, glitch or colour-split transitions (a flash risk), UI micro-interactions, and playful overshoot on words.

## Meaningful verbs

Pick the verb from the words on the slide, then find the motion:
- **Build:** pieces accumulate.
- **Break, tear, crack:** the turn.
- **Join, stitch:** reconciliation.
- **Open:** invitation, access.
- **Fall:** what is overcome.
- **Rise:** resurrection, hope.
- **Fill:** provision, the Spirit.
- **Transform:** one thing becomes another (a manger's shadow becomes a cross).
- **Follow:** grace behind you.
- **Hold still:** awe.

If you cannot name the verb a scene's motion performs, the motion is decoration. Simplify it.

## Checking it

- Watch the clip at full speed, then scrub it slowly in the Studio (`npm run studio`).
- Look at the critique strips (`npm run critique:packet`): first frame, 1 s, 2 s, 3 s, held.
- Read the numbers: settles (words readable) by about 1.6 s, at rest by about 3.2 s, no jumps over 14, ending still.
