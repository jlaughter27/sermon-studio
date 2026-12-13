# Sermon Studio

Sermon Studio turns a sermon manuscript into animated slide clips made for **your** screen: one MP4 per slide, numbered in order, with a printable cue sheet for whoever runs slides on Sunday.

You do not need to know how to code. You work with an AI coding assistant (Claude Code is what this was built with) that runs the steps and asks you questions about your church and your screen.

![Sample slides animating](samples/kit-motion.gif)

## What it makes

**Every week: manuscript to slides.** Mark the lines that belong on screen with `(slide)` or bold, paste scripture with its reference, and the studio builds the deck. This is the sample message that ships in this folder, exactly as it comes out:

![Every slide of the sample message](samples/kit-sample-message.jpg)

Three promises it keeps:

- **Scripture is shown word for word** as it is in your manuscript. It is never shortened and never looked up for you. A long passage is split across slides.
- **Your wording is kept.**
- **Nothing unreadable goes on screen.** Text is measured against your screen and your room. If it would be too small, the studio stops and asks for the text to be split.

**Four colour looks**, changeable every series (forest, ember, midnight, plum):

![The same slides in four looks](samples/kit-four-looks.jpg)

**Hand-built scenes for special series.** The same engine can carry scenes designed for one message. These are from one church's Advent series:

![Hand-built scenes from an Advent series](samples/custom-scenes-advent-peace.jpg)

![A hand-built scene: the dividing walls part](samples/custom-scene-walls.gif)

**25 more ideas.** A showcase of other scenes the engine has made: Greek word studies, timelines, stained glass, water, marble, countdowns and more.

![Six of the showcase scenes in motion](samples/showcase-montage.gif)

![All 25 showcase scenes](samples/showcase-gallery.jpg)

Ten-second clips of every one, with a line on what each shows, are in [`samples/`](samples/README.md).

## Getting started

1. Install [Node.js](https://nodejs.org) (20 or newer, the "LTS" download), [Git](https://git-scm.com) and [Claude Code](https://claude.com/claude-code).
2. Download this folder (`git clone`, or the green **Code** button and **Download ZIP**).
3. Open the folder in Claude Code and say: **"Set this up for our church."**

The assistant checks what is installed, asks about your church, your screen and how slides are run on Sunday, then makes a test pattern for you to put on the real screen. After that, each week is: give it the manuscript and say **"Build this week's slides."**

Plain-language guide for people: [docs/INSTALL-FOR-PASTORS.md](docs/INSTALL-FOR-PASTORS.md).

## For the AI assistant

Start with [docs/START-HERE.md](docs/START-HERE.md) and follow it from the top. It covers the install check, the questions to ask the church, the screen test, the sample message and the weekly steps. `CLAUDE.md` holds the rules for working in this folder.

The commands you will use most:

| Command | What it does |
|---|---|
| `npm install` | installs the studio's packages (once) |
| `npm run doctor` | says whether this folder is ready and what the next step is |
| `npm run setup:church -- --name=… --width=… --height=…` | saves the church's answers |
| `npm run screen:test` | makes the test pattern for the real screen |
| `npm run deck:from-manuscript -- "<file>" --select` | manuscript to slide plan to deck, with a text-size check |
| `npm run export:sunday` | renders and checks every clip, writes the cue sheet |

## Try it in a few minutes

The sample message is already selected, so a fresh copy can render straight away:

```bash
npm install
```

```bash
npm run doctor
```

```bash
npm run export:sunday
```

The clips land in `out/sunday-pack/sample-psalm-23/`. The first render downloads a small copy of Chrome that the renderer uses; that happens once.

## What is not in this folder

- **Licensed typefaces, photos, video and textures.** The weekly slides do not need any of them. Some of the hand-built showcase scenes do; [docs/ASSETS-NOT-INCLUDED.md](docs/ASSETS-NOT-INCLUDED.md) lists each file and where it goes.
- **A church's settings.** `church.config.json` starts as a placeholder until setup is done.

## Good to know

- The computer needs **internet while it renders** (some typefaces are fetched as the renderer starts).
- Nothing here needs a paid account or an API key. The optional AI image tools cost money per image and stay off unless you turn them on.
- [Remotion](https://remotion.dev), the tool that draws the slides, has its own licence. Churches and other non-profits use it free; see [remotion.dev/license](https://remotion.dev/license).
- Follow your Bible translation's rules for displaying its text. The sample uses the King James Version, which is in the public domain.
- This studio is shared privately. No open-source licence has been chosen for it yet, so please ask before passing it on.

## More

- [docs/START-HERE.md](docs/START-HERE.md): setup and weekly steps
- [manuscripts/README.md](manuscripts/README.md): how to mark a manuscript, and the slide plan format
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): what is inside, for people changing the studio itself
