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
- Look at the critique strips (`npm run critique:packet`): first frame, 1 s, 2 s, held.
- Read the numbers: settles (words readable) by about 1.6 s, at rest by about 3.2 s, no jumps over 14, ending still.
