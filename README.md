# Sermon Studio

Sermon Studio designs a custom set of animated slides for each sermon, made for **your** screen: one MP4 per slide, numbered in order, with a printable cue sheet for whoever runs slides on Sunday.

It is not a template pack. Each week your AI assistant reads the whole manuscript, finds the one picture the sermon keeps returning to, and designs every slide as its own scene, so the set carries that idea from the first slide to the last. You do not need to know how to code. You work with an AI coding assistant (Claude Code is what this was built with) that asks you questions, shows you its plan, and builds when you say yes.

## What it makes

**A custom set for each message.** This is one church's Advent sermon, "No More Dividing Walls". The sermon names the walls between us and God and between each other. So the slides build a wall one course at a time as each wall is named, tear it open at "But now in Christ Jesus…", and clear it away by the closing line. Along the way the manger's shadow becomes a cross, and the city's gates stand open.

![A custom scene: the dividing walls part](samples/custom-scene-walls.gif)

![Twelve slides from the Advent "No More Dividing Walls" set](samples/custom-scenes-advent-peace.jpg)

How that set was thought through, slide by slide: [docs/examples/ADVENT-PEACE-WALKTHROUGH.md](docs/examples/ADVENT-PEACE-WALKTHROUGH.md).

Three promises every set keeps:

- **Scripture is shown word for word** as it is in your manuscript. It is never shortened and never looked up for you. A long passage is split across slides.
- **Your wording is kept.** You approve the words, and then the design, before anything is built. Any short added lines are listed for your approval.
- **Nothing unreadable goes on screen.** Text is measured against your screen and your room, and the studio checks that every word you approved is actually on each slide.

**A quick plain version for a short week.** The same manuscript can become clean, readable slides in a few minutes, in one of four colour looks. This is the sample message that ships in this folder:

![Every slide of the sample message, plain version](samples/kit-sample-message.jpg)

![The same plain slides in four looks](samples/kit-four-looks.jpg)

![Plain slides animating](samples/kit-motion.gif)

**25 more ideas.** A showcase of other scenes the engine has made: Greek word studies, timelines, stained glass, water, marble, countdowns and more.

![Six of the showcase scenes in motion](samples/showcase-montage.gif)

![All 25 showcase scenes](samples/showcase-gallery.jpg)

Ten-second clips of every one, with a line on what each shows, are in [`samples/`](samples/README.md).

## Getting started

1. Install [Node.js](https://nodejs.org) (20 or newer, the "LTS" download), [Git](https://git-scm.com) and [Claude Code](https://claude.com/claude-code).
2. Download this folder (`git clone`, or the green **Code** button and **Download ZIP**).
3. Open the folder in Claude Code and say: **"Set this up for our church."**

The assistant checks what is installed, asks about your church, your screen and how slides are run on Sunday, then makes a test pattern for you to put on the real screen. After that, each week is: give it the manuscript and say **"Build this week's slides."** It shows you the words, then a short design plan (the main picture, how it changes through the sermon, one line per slide), and builds when you approve. Say **"just the plain version this week"** when time is short. Starting a new series? Say **"Plan the series"** and it designs one idea for every week before week one. After a Sunday, tell it what landed and what missed; it remembers. Once the slides are approved, it offers the rest of the week (social graphics, a small-group guide, a devotional, sermon notes with blanks) and makes only what you pick, with every scripture quotation copied word for word from your manuscript.

Plain-language guide for people: [docs/INSTALL-FOR-PASTORS.md](docs/INSTALL-FOR-PASTORS.md).

## For the AI assistant

Start with [docs/START-HERE.md](docs/START-HERE.md) and follow it from the top: install check, the questions to ask the church, the screen test. `CLAUDE.md` holds the rules for working in this folder.

**Every week, dream up a custom set.** Follow `.claude/skills/custom-sermon-build/SKILL.md` and study [the worked example](docs/examples/ADVENT-PEACE-WALKTHROUGH.md) first. You are the designer: only the words and readability are fixed, and the rest is yours to imagine, with the pastor's approval of the direction. The plain kit (`.claude/skills/sunday-deck/`) is the fallback for short weeks, not the goal.

The commands you will use most:

| Command | What it does |
|---|---|
| `npm install` | installs the studio's packages (once) |
| `npm run doctor` | says whether this folder is ready and what the next step is |
| `npm run extras:check` | lists the typefaces, textures, video and plates still to gather ([guide](docs/GET-THE-EXTRAS.md)) |
| `npm run setup:church -- --name=… --width=… --height=…` | saves the church's answers |
| `npm run screen:test` | makes the test pattern for the real screen |
| `npm run deck:from-manuscript -- "<file>" --custom --plan-only` | the exact words for every slide, for the preacher to approve |
| `npm run scene:new -- --all` | starts one custom scene per slide, with the words, sizes and motion rules built in |
| `npm run deck:fit` | checks every word is on screen and large enough, and makes a contact sheet |
| `npm run export:sunday` | renders and checks every clip, writes the cue sheet |
| `npm run qa:read` | reads the words back off every finished slide, to catch covered, clipped or faint words (Mac) |
| `npm run qa:motion` | when each clip comes to rest, flashing (WCAG), big jumps between slides, slides that look alike or share one layout |
| `npm run critique:packet -- <deck>` | frame strips, measurements and a review sheet for a fresh critic |
| `npm run pitch:frames -- <deck> --slide=<id>` | two or three versions of one slide side by side, to choose by eye |
| `npm run week:new` · `week:check` · `week:pdf` · `week:social` | the rest of the week: small-group guide, devotional, notes with blanks, social graphics, recap email |
| `npm run forge:preview -- <effect>` · `forge:render` | seamless background loops rendered in Blender (optional, free) |
| `npm run retro:show` · `retro:add` | what this church loved and never wants again, read before every build |
| `npm run image:make` · `image:cutout` · `image:depth` · `image:upscale` | pictures made on this computer, free (optional, Apple Silicon) |
| `npm run video:smooth -- <clip>` | smooth slow motion for filmed footage (optional) |
| `npm run qa:iris` | EA's IRIS second opinion on flashing, red flashes and striped patterns (optional) |
| `npm run showcase:blender` | re-render the six Blender showcase films after changing a scene (optional; needs Blender; `npm run showcase:assets` first for the Cycles films) |

## Try it in a few minutes

The plain version of the sample message is already selected, so a fresh copy can render straight away:

```bash
npm install
```

```bash
npm run doctor
```

```bash
npm run export:sunday
```

The clips land in `out/sunday-pack/sample-psalm-23/`. The first render downloads a small copy of Chrome that the renderer uses; that happens once. To see a custom set, open the Advent example in the Studio (`npm run deck:select -- advent-week2-peace-walls`, then `npm run studio`).

## What is not in this folder

- **Some typefaces, textures, video clips and photographic plates** that may not be passed on. New custom sets and the plain version do not need them; the showcase scenes, gold-foil lettering and depth plates do. Your assistant can gather them for you: [docs/GET-THE-EXTRAS.md](docs/GET-THE-EXTRAS.md) gives it every file, the official place to get it (the typefaces are free from Fontshare), what to look for when a replacement is needed, and a command that puts each file in place. `npm run extras:check` shows what is still missing.
- **A church's settings.** `church.config.json` starts as a placeholder until setup is done.

## Good to know

- The computer needs **internet while it renders** (some typefaces are fetched as the renderer starts).
- Nothing here needs a paid account or an API key. The optional AI image tools cost money per image and stay off unless you turn them on.
- [Remotion](https://remotion.dev), the tool that draws the slides, has its own licence. Churches and other non-profits use it free; see [remotion.dev/license](https://remotion.dev/license).
- Follow your Bible translation's rules for displaying its text. The sample uses the King James Version, which is in the public domain.
- This studio is shared privately. No open-source licence has been chosen for it yet, so please ask before passing it on.

## More

- [docs/START-HERE.md](docs/START-HERE.md): setup and weekly steps
- [docs/examples/ADVENT-PEACE-WALKTHROUGH.md](docs/examples/ADVENT-PEACE-WALKTHROUGH.md): a custom set, slide by slide
- [manuscripts/README.md](manuscripts/README.md): how to mark a manuscript, and the slide plan format
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): what is inside, for people changing the studio itself
