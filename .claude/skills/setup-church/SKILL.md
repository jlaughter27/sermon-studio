---
name: setup-church
description: First-time setup of Sermon Studio for a church. Use when someone has just received the studio, says "set this up for our church", changes screens or presentation software, or when church.config.json still has example values. Checks what is installed, interviews the pastor about the church, screens and booth, saves the answers, and proves them with a test pattern on the real screen.
---

# Set up Sermon Studio for a church

Read `docs/START-HERE.md` first. It is the full procedure; this skill is the order of work.

## 1. Check the computer

Run `npm run doctor` and report plainly what it says. It checks Node.js (20 or newer), Git, the studio's packages, the church settings, the active deck and the internet connection, and ends with the next step.

- If the packages are missing: `npm install`, after telling the person it downloads the studio's packages.
- A note that licensed typefaces and artwork are "not in this copy" is expected in a shared copy and is not a problem.

Do not install anything without telling the person what and why, and getting a yes.

## 1B. Offer the extras

Run `npm run extras:check`. Tell the person, in a few lines, what a shared copy leaves out (Fontshare typefaces, foil and paper textures, a few video clips, photographic plates) and that new custom sets work without them, but the showcase scenes and the richest looks need them. If they want them, follow `docs/GET-THE-EXTRAS.md` step by step, asking before each download. Doing it now or after the interview are both fine.

## 2. Interview

Ask the questions in `docs/START-HERE.md` section 2 in plain words, three or four at a time, not as one long form. Rules:

- Never guess a screen size, safe area, translation or web address. If the person does not know, tell them where to look (the presentation program's screen settings, the LED wall installer's paperwork) and wait.
- The current example values in `church.config.json` are not answers.
- Write down each answer as you go so nothing is asked twice.

## 3. Save

Save with one `npm run setup:church -- --flag=value …` command using only the answers you have (flags are listed in `docs/START-HERE.md` section 3 and at the top of `scripts/setup-church.mjs`). Say so explicitly when there is no web address (`--qr=none`) and no second screen (`--no-extra-screens`), and keep the answers that do not have their own flag in `--notes="…"`. Read the saved settings it prints back to the person.

## 4. Prove it on the real screen

Run `npm run screen:test`, give the person `out/screen-test/SCREEN-TEST.mp4`, and ask the three questions from section 4 (all edges visible? dashed box in the right place? smallest readable line from the back row?). Adjust with `npm run setup:church -- --safe-h=… --safe-v=… --min-scripture=…` and repeat until all three are right.

## 5. Make the sample message for this screen

Build and export the sample that ships with the studio:

- `npm run deck:from-manuscript -- manuscripts/sample-psalm-23.plan.md --look=<their look> --select`
- `npm run export:sunday`

Ask the person to play two or three clips from `out/sunday-pack/sample-psalm-23/` on the real screen in their Sunday program, and confirm: words inside the visible area, scripture readable from the back, and the clip ends the way the booth expects.

## 6. Finish

Run `npm run doctor` again; it should end with "Ready". Tell the person, in a few lines: the screen size and safe area that were saved, the minimum text size, how the booth plays clips, and that the weekly step is "give me this week's manuscript". Then offer to build their first custom set with the `custom-sermon-build` skill, and show them the Advent example (`docs/examples/ADVENT-PEACE-WALKTHROUGH.md`, `samples/clips/custom-*.mp4`) so they know what to expect.

Never copy the church's name, address, or anything from `local-events/` or `public/local/` into a web search or any outside service.
