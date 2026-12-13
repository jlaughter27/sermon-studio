# Start here — setting up Sermon Studio for a new church

This page is written for **the AI assistant (Claude Code) working with a pastor or media volunteer**, and is plain enough for the pastor to read too. Follow it top to bottom the first time. After that, the weekly job is the last section.

What the studio does: it turns a sermon manuscript into a **custom set** of animated slide clips (MP4 files) sized for the church's own screen: one clip per slide, numbered in order, with a printable cue sheet for the booth. Each week's set is designed for that message, with one visual idea carried through every slide (see `docs/examples/ADVENT-PEACE-WALKTHROUGH.md`). A plain template version exists for short weeks.

---

## 1. What has to be installed

Check each one; install only what is missing, and tell the person what you are installing and why before you do it.

| Needed | Why | Check | Get it |
|---|---|---|---|
| **Node.js 20 or newer** | runs the studio | `node --version` | nodejs.org (the "LTS" download) |
| **Git** | to download and update the studio | `git --version` | git-scm.com (Mac: it offers to install itself) |
| **Claude Code** | the assistant that runs the steps | already running if you are reading this | claude.com/claude-code |
| **The studio's own packages** | Remotion (the renderer) and the rest | a `node_modules` folder exists | `npm install` inside the studio folder |
| A program that plays video slides | ProPresenter, or anything that plays MP4 | ask | — |

Optional:

| Optional | What it adds | Get it |
|---|---|---|
| **poppler** | reads PDF manuscripts directly, including which lines are **bold** and which are coloured | Mac: `brew install poppler` · Windows: use a text copy of the manuscript instead |

Things to know before the first render:

- The first render downloads a small copy of Chrome that Remotion uses to draw the slides. That is expected and happens once.
- **The computer needs internet when it renders.** The built-in "Paper & Ink" look carries its own typefaces (installed by `npm install`), but the studio's older hand-built themes fetch theirs from Google Fonts as the renderer starts, even for slides that do not use them. Without a connection a render stops after about 40 seconds with a "Fetching … font" timeout.
- Nothing here needs a paid account or an API key. Do not add one, and never run anything that costs money without the person saying yes in the chat.
- Remotion (the renderer) has its own licence. Churches and other non-profits can use it free; read https://remotion.dev/license if the organisation is anything else.

First-time commands, from inside the studio folder:

```bash
npm install
```

```bash
npm run doctor
```

`doctor` checks the programs, the packages, the church settings and the internet connection, and ends with one line saying what to do next. Lines marked ✗ must be fixed. A line marked → is the next setup step. In a fresh copy it will say the church has not been set up yet: that is expected, carry on with section 2.

Two notes it may print that are **not** problems:

- "licensed typefaces, photos and videos … are not in this copy" — the hand-built showcase scenes were made with files that may not be passed on. Sunday slides do not use them. `docs/GET-THE-EXTRAS.md` lists them.
- "poppler is not installed" — only needed to read PDF manuscripts directly.

Optional, ask first: Remotion publishes its own skills for assistants (`npx remotion skills add`). They help when designing new animated scenes. They are not needed for weekly slides.

### 1B. Get the extras (recommended, once)

A shared copy leaves out typefaces, textures, video clips and photographic plates that may not be passed on. New custom sets and the plain kit work without them, but the showcase scenes, gold-foil lettering and photographic depth plates need them to look like the original. Follow `docs/GET-THE-EXTRAS.md`: it lists every file, where to get it officially (the typefaces are free from fontshare.com), what to search for when a stock replacement is needed, and how to put each file in place. Ask before every download.

```bash
npm run extras:check
```

---

## 2. Interview the church (ask, don't guess)

Ask these in plain words, a few at a time. The answers about the church, the screen, the booth and the look are saved by one command (section 3). The others (who runs slides, how the sermon is written) shape how you work with this person; save them as short notes with the same command so nobody has to ask again. If the person does not know an answer, say how to find it; do not make one up.

**About the church**
1. What is the church's name, and its city and state? If it meets in more than one place, what is this campus called? (Most churches: no campus name.)
2. Which Bible translation do you preach from? (This is only the label shown under each passage — "ESV", "NIV", "CSB"… The studio never looks verses up; the words come from the manuscript.)
3. Is there one web address you send people to (connect card, giving, prayer)? Only needed if a slide will ever show a QR code. If there is none, that is fine: it is saved as "none".

**About the main screen** — the one the congregation reads
4. What is it: an LED wall, a projector, or TVs?
5. What picture size does the presentation computer send to it, in pixels? (ProPresenter: *Screens → Configure Screens* shows it, for example 1920 × 1080. An LED wall often has an unusual size such as 1900 × 700 — the installer's paperwork or the wall's processor shows it.)
6. Is any part of the screen hidden or hard to see — behind the band, a pulpit, side sections that wrap around, a strip the camera crops? Roughly how much on each side, and top and bottom?
7. About how wide is the lit screen in feet, and how far is the back row from it? (This sets how big text has to be. A tape measure or pacing it off is fine.)

**About how slides are run**
8. Which program plays the slides on Sunday?
9. When a video slide reaches its end, what happens: does it **stop on the last picture**, **loop**, or do you cue an intro clip and then a looping clip? (ProPresenter: the media's *Playback behaviour* — "Stop", "Loop", or "Loop for a count".) If unsure, choose "stops on the last picture"; it is the most common and the safest.
10. Who runs slides, and how do files get to that computer (USB stick, shared folder, same computer)?

**About the manuscript**
11. How do you write your sermon — Word, Pages, Google Docs, something else — and can you save it as a PDF?
12. How do you show which lines belong on the screen? The studio understands two ways: typing `(slide)` at the end of the line, or making the line **bold**. Scripture is recognised by its reference at the end of the passage ("John 3:16–17", "Re 22:20–21").

**About the look**
13. Which colour family suits this series: **ember** (warm red-orange), **midnight** (deep blue), **forest** (green), or **plum**? It can change every series.
14. Are there other screens that need their own version (a lobby TV, the livestream)? If not, say so in the command (`--no-extra-screens`). If so, note the size of each; each one is added to the `extraScreens` list in `church.config.json` (the shape is shown in `church.config.example.json`), and then `npm run export:sunday -- --screen=<its id>` renders the deck for it.

---

## 3. Save the answers

One command, with only the answers you have:

```bash
npm run setup:church -- --name="Grace Church" --city="Tulsa, OK" --width=1920 --height=1080 --safe-h=0.08 --safe-v=0.08 --translation=NIV --playback=play-once-hold-last-frame --screen-width-ft=16 --back-row-ft=70 --look=midnight --qr=none --no-extra-screens --screen-type=projector --program="ProPresenter 7" --notes="One volunteer runs slides from the same computer. Sermon is written in Word, saved as PDF, slide lines marked (slide)."
```

- `--safe-h` and `--safe-v` are the share of the picture to keep clear on each side and on top/bottom (0.08 = 8%). A normal projector or TV: 0.08 and 0.08. A wide LED wall whose ends wrap or sit behind people: often 0.20–0.25 on the sides.
- `--playback` is one of `play-once-hold-last-frame`, `loop`, `intro-then-loop` (question 9).
- `--qr=https://…` saves the web address; `--qr=none` saves that there is none. `--campus="North Campus"` or `--campus=none`.
- `--no-extra-screens` removes the example second screen. Use it unless the church really has one.
- `--screen-type`, `--program` and `--notes` are kept as notes for whoever works here next (questions 4, 8, 10, 11, 12). They do not change how slides are drawn.
- Running it again with one flag changes just that one thing. Everything else is kept. It prints everything that is now saved; read that back to the person.
- There is also a question-by-question version, `npm run setup:church` with no flags, that a person can run in a terminal. It covers the church, the screen size, the safe area and playback, but not the look or the smallest text size, so the flags above are the complete way.

---

## 4. Test on the real screen (do not skip)

```bash
npm run screen:test
```

This makes `out/screen-test/SCREEN-TEST.mp4` and a `.png`. Ask the person to put the clip on the real screen and tell you three things:

1. **Can you see the gold frame and all four corner marks?** If an edge is missing, the picture size in question 5 is wrong, or the screen is cropping. Fix the size before anything else.
2. **Does the dashed box cover the part of the screen everyone can see?** If words inside the box would be hidden, raise `--safe-h` / `--safe-v`. If the box is much smaller than it needs to be, lower them.
3. **From the back row, which is the smallest line you can read easily?** Each line of sample text is labelled with its size in pixels (for example 45px, 58px, 71px; the sizes depend on the screen). The label in yellow, also shown as "now …px" at the bottom, is the size the studio is using at the moment. Save the size printed beside the smallest line that reads easily:

```bash
npm run setup:church -- --min-scripture=58
```

That number is the floor for scripture and other body text. Small labels (a reference under a passage, a kicker above a title) are allowed to be about two-thirds of it.

Run the test again after any change.

### Then make the sample message for this screen

This uses the quick plain version on purpose: it tests the screen, not the design. A short sample message ships with the studio (`manuscripts/sample-psalm-23.md` is the marked manuscript, `manuscripts/sample-psalm-23.plan.md` the slide plan made from it). Build it for the screen you just set up and export it. A plan carries its own look on its `# Look:` line (the sample says forest), so add `--look=` to see it in the look this church chose:

```bash
npm run deck:from-manuscript -- manuscripts/sample-psalm-23.plan.md --look=midnight --select
```

```bash
npm run export:sunday
```

Ask the person to play two or three clips from `out/sunday-pack/sample-psalm-23/` on the real screen, in the program they use on Sunday. This is the real test of everything above: the words sit inside the visible area, the scripture is readable from the back, and the clip ends the way the booth expects (holds its last picture, or loops). When that looks right, setup is finished. Run `npm run doctor` once more; it should end with "Ready".

Then tell the person, in a few lines: the screen size and safe area that were saved, the smallest text size, how the booth should play clips, and that from now on the weekly step is "here is this week's manuscript".

---

## 5. Rules the assistant keeps, every week

1. **Scripture is shown word for word, exactly as it is in the manuscript.** Never shorten it, never "fix" it, never fetch it from the internet. A long passage is split across slides; it is never trimmed.
2. **The preacher's wording is kept.** The only changes allowed are spacing and curly quotation marks. Anything else is the preacher's call — ask.
3. **Everything readable stays inside the safe area**, and nothing goes on screen below the minimum size. The studio refuses to render a slide that breaks this; do not work around it — split the text.
4. **The person approves the slide plan before export.** Show them the list of slides and the contact sheet.
5. **Only hand over a pack the export said was fully verified.** If the export ends with a failure, the pack is not ready.
6. **Private things stay private:** `local-events/`, `public/local/`, member names, photos. Do not copy them anywhere or put them in a search.
7. **Nothing that costs money, and no new installs, without a clear yes in the chat.**
8. **Every week is a custom set** (section 6) unless the person asks for the plain version (section 6B).

---

## 6. Every week: a custom set for the message

This is the main job. The full procedure, with the craft notes, is `.claude/skills/custom-sermon-build/SKILL.md`. Before the first build, read the worked example `docs/examples/ADVENT-PEACE-WALKTHROUGH.md` and watch `samples/clips/custom-*.mp4`.

In short:

1. **Words first.** Build the slide plan, show it, fix it until the preacher says the words are right:

```bash
npm run deck:from-manuscript -- "path/to/sermon.pdf" --series="Advent" --title="No More Dividing Walls" --custom --plan-only
```

2. **Dream before you design.** Run `npm run retro:show` first (what this church has loved and never wants again; if last Sunday has no retro, ask two quick questions with the `sunday-retro` skill). If a series bible exists (`manuscripts/series/`), start from its plan for this week. Read the whole manuscript. Map its movements (the points, the turn, the landing), gather the concrete images it touches, pitch three different governing images, and choose the one that can change the most as the sermon moves. Take creative liberties: invent pictures the manuscript never describes, when they are true to each slide's meaning. If the message belongs to a series, keep last week's look (`src/bespoke/<last week>/theme.tsx`).
3. **Write the design brief** from `manuscripts/DESIGN-BRIEF-TEMPLATE.md`: the series look, how the image changes slide by slide, and one block per slide (role, visual idea from its own words, layout, what the motion means, what carries over). List any added accent lines for approval. **Show it to the preacher** and adjust until they are excited about it.
4. **Build:**

```bash
npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select
```

```bash
npm run scene:new -- --all
```

Every slide shows a plain version of its words until its scene is designed, so the deck always renders. Set the series look in `src/bespoke/<name>/theme.tsx`, then design each scene: first all slides roughly, then motion and detail.

5. **Check:** (to export a single slide while working: `npm run export:sunday -- --prefix=<slide id>`) `npm run deck:fit` must show ✓ for every slide (every approved word on screen, nothing too small, nothing "not measured"). `npm run deck:lint` lists any slide still showing the plain version. Look at the contact sheet in order. Then `npm run critique:packet -- <name>` and give `out/critique/<name>/REVIEW.md` to a fresh agent with the `frame-critic` skill (readability, whether each picture says something about its own words, whether the idea travels). Two rounds at most.
6. **Export and hand over** exactly as in section 6B, steps 3–5.
7. **Offer the rest of the week** once the slides are approved (the `sermon-week-kit` skill): social graphics, a small-group guide, a daily devotional, a family page, notes with blanks, a prayer guide, a recap email, YouTube text. Make only what the person picks:

   ```bash
   npm run week:new -- --only=small-group,devotional,notes
   ```

   Fill in the drafts in `manuscripts/<name>.week/`, then `npm run week:check` (every scripture quotation must match the manuscript word for word), `npm run week:pdf`, and `npm run week:social -- --slides=<id>,<id>` for phone-sized graphics. These work on the selected deck.

### A new series

Before week one of a new series, use the `series-planner` skill: one governing world for every week, the series look and motion style, and a series bible in `manuscripts/series/` that every weekly build starts from.

## 6B. The quick plain version (short weeks)

Clean, readable template slides in a few minutes. Use it when the person asks for it, for a guest speaker, or when there is no time for a custom set. Build without `--custom` (a plan that says `# Build: custom` switches back with `--kit`).

**Step 1 — Read the manuscript and build the slides**

```bash
npm run deck:from-manuscript -- "path/to/sermon.pdf" --series="Advent" --title="The End of the Story" --select
```

The manuscript can be anywhere on the computer; give its path. It reads `.pdf` (needs poppler), `.txt` and `.md`, and `.docx` on a Mac. Always pass `--title` (and `--series` if there is one): they become the title slide and the name used for the files, `<series>-<title>` in lower case with dashes ("John" + "Light in the Dark" gives `john-light-in-the-dark`). The command prints the exact paths.

It prints every slide in order, measures every piece of text on the real canvas, and writes:

- `manuscripts/<name>.plan.md` — the words on every slide, in plain text
- `out/qa/<name>/fit-sheet.jpg` — a picture of every slide

Scripture is labelled with the church's translation. If this message quotes a different one, add `--translation=KJV` here, or change the `# Translation:` line in the plan afterwards.

In the size table, "main text" is the passage or statement on each slide, and "tightest piece" is whichever text is closest to its own minimum (often a small label).

Read the "PLEASE CHECK" notes it prints. They list anything it changed or was unsure about.

If it says it cannot tell which lines go on screen, the manuscript has no `(slide)` marks and no bold. Either ask the preacher to mark it, or read the manuscript yourself, agree the on-screen lines with the preacher, and write the plan file by hand (the format is described at the top of any plan file and in `manuscripts/README.md`).

**Step 2 — Show the preacher and fix the plan**

Show the slide list and the contact sheet. To change anything — wording, order, which slides are split or merged, a highlighted word — edit `manuscripts/<name>.plan.md`, then rebuild from the plan:

```bash
npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select
```

Rebuilding from a plan never rewrites the plan: it is the person's file. Running the command on the manuscript again writes a fresh plan and keeps the edited one beside it as `<name>.plan.previous-….md`.

**Step 3 — Export**

```bash
npm run export:sunday
```

The export first runs the deck check (`npm run deck:lint`: leftover `(slide)` marks, placeholder text, sample copy; it prints one "Taste & Pacing" line and a ✓ when the deck passes) and stops if it fails. Then it writes numbered clips, a cue sheet and a contact sheet to `out/sunday-pack/<name>/` and checks every finished file (length, size, clean playback).

To look before spending the render time, `npm run export:sunday -- --stills-only` makes only the contact sheet. That is a preview, not a pack: it makes no clips and no cue sheet. **If it ends with a ✗, do not hand the pack over** — read the reason, fix it, export again.

**Step 4 — Check the finished pictures (optional, about a minute)**

```bash
npm run qa:read
```

```bash
npm run qa:motion
```

`qa:read` reads each slide's words back off the finished frame (on a Mac). It lists any slide where approved words did not read: covered, clipped, too faint, or lost in texture. Ornate script faces can read poorly even when people read them easily. `qa:motion` reports how quickly each slide settles, whether anything flashes or jumps, and slides that look alike. A flash failure must be fixed. Everything else is advice for improving a design, not a reason to stop.

**Step 5 — Hand over**

Give the booth the numbered clips and `SUNDAY-CUE-SHEET.html` from `out/sunday-pack/<name>/` (copying the whole folder is fine). The cue sheet lists every clip in order with a picture and tells the operator how to play it (hold the last frame, or loop).

The folder also holds `SUNDAY-QA-SHEET.jpg` (every slide at a glance), `thumbs/` (the pictures the cue sheet uses) and `.render-cache.json` (lets the next export skip slides that did not change). If there is a `_stale/` folder, it holds clips from earlier runs that are no longer in the deck. Do not play those.

---

## 7. When something goes wrong

| What you see | What it means | What to do |
|---|---|---|
| `TEXT DOES NOT FIT on "…"` | that slide's words cannot be shown at a readable size | split it into two slides in the plan (or ask the preacher to shorten it) and rebuild |
| "I can't tell which lines belong on the screen" | no `(slide)` marks and no bold in the manuscript | mark the lines, or write the plan by hand |
| "PARAGRAPH BREAKS WERE GUESSED" | the text had no blank lines between paragraphs | compare every slide against the manuscript; a PDF or a text file with blank lines avoids this |
| "Restored letters the PDF copy dropped" | copying from a PDF lost letter pairs like "fi" | confirm each repaired word is right |
| `QR SLIDE HAS NO WEB ADDRESS` | a QR slide has no link | set `--qr=` in setup, or `qrUrl` on that slide |
| Export ends with "FAILED" clips | those clips are not in the pack | read the reason beside each one; export again after fixing |
| A clip looks frozen or pops when it repeats | the booth is looping a play-once clip (or the other way round) | re-check question 9 and set `--playback` to match |
| `npm install` prints "npm warn install-scripts …" | newer versions of npm skip packages' own install steps unless approved | nothing, if `npm run doctor` and a render work (they did in testing on a Mac). If a render later says a program inside a package is missing, run `npm rebuild` and try again |
| A render fails with a GPU, WebGL or `angle` error | renders draw on the graphics card by default on Mac and Windows (faster), and this computer's card or driver refused | put `SERMON_STUDIO_GL=swangle ` in front of the command (for example `SERMON_STUDIO_GL=swangle npm run export:sunday`) to draw in software; it is slower but works everywhere |
| `KIT TYPEFACES DID NOT LOAD` | the studio's packages are missing or incomplete | run `npm install`, then render again |
| A render stops with `Timeout … Fetching … font` | no internet (older themes fetch typefaces from Google Fonts at start-up) | connect and render again |
| "Note: licensed typeface and artwork files … are not in this folder" | expected in a shared copy | nothing; Sunday slides do not use them |
| A hand-built showcase scene stops with "could not load" and a file under `public/` | that scene needs artwork that is not in this copy | add your own file at that path (`docs/GET-THE-EXTRAS.md`), or use a different scene |
| The plan was rebuilt from the manuscript and the edits seem gone | the edited plan was kept beside the new one as `<name>.plan.previous-….md` | copy the lines you want back into `<name>.plan.md` (or replace it with the previous file), then rebuild from the plan |
| Need last week's deck again | every deck stays in `src/decks/` | `npm run deck:select -- <name>`, then export |
| Scripture shows the wrong translation label | the label comes from the plan's `# Translation:` line | change that line (or end one tag with it: `[SCRIPTURE John 3:16 KJV]`) and rebuild |
| `✗ WORDS DIFFER — … “word” is not on screen in that order` | a custom scene shows different words from the approved plan (typed in, shortened, or reordered) | draw the slide's words from props (`props.body`, `props.headline`, `props.slide…`), never typed into the scene |
| `! not measured: draw this scene's text with FitBlock` | a custom scene sets its text some other way, so its words and size cannot be checked | use `FitBlock` for every readable word (see any scene `npm run scene:new` starts) |
| `[not-designed-yet] … still show the plain kit version` | those custom slides have no scene yet (this appears before `scene:new`) | `npm run scene:new -- --all`, then design them, or keep them plain on purpose |
| `[design-notes] … still say TODO` | a scene's notes at the top of its file were never filled in | fill them in from the design brief: role, visual idea, layout, motion, what carries over |
| `SLIDE HAS NO TEXT` | a slide in the plan has a tag with nothing under it | add the words or delete that block |
| `TOO MANY POINTS` | a hand-written points slide has more than four | split the list (the plan does this for you) |
| "…already exists and was not made by this command" | the name would replace a hand-built deck | pick another `--slug=`, or add `--overwrite` if you mean it |
| "Deck check found problems … Nothing was exported" | the export runs `deck:lint` first and it failed | fix the ✗ lines it lists |

More detail for people changing the studio itself is in `CLAUDE.md` and `docs/ARCHITECTURE.md`.
