# Sermon Studio — getting started (for pastors and media teams)

Sermon Studio designs a custom set of animated slides for each sermon, made for **your** screen — one MP4 per slide, numbered in order, with a printable cue sheet for whoever runs slides. It is not a template pack: each week the assistant reads your manuscript, finds the picture your sermon keeps returning to, and designs every slide around it.

You do not need to know how to code. You work with an AI assistant (Claude Code) that runs the steps and asks you questions.

## What you need

- A Mac or Windows computer
- **Node.js 20 or newer** — nodejs.org, the "LTS" download
- **Git** — git-scm.com
- **Claude Code** — claude.com/claude-code
- A program that plays video slides (ProPresenter or similar)
- Internet while slides are being made (some typefaces are fetched as the renderer starts)

No paid accounts or API keys are required.

## First time

1. Put the studio folder on your computer and open it in Claude Code.
2. Say: **"Set this up for our church."**

Claude will check what is installed, then ask about your church, your screen and how slides are run on Sunday — things like the screen's size in pixels, whether any part of it is hidden, how far the back row sits, and which Bible translation you preach from. It then makes a **test pattern** for you to put on the real screen, so the safe area and the smallest readable text size are set from what your room actually looks like, not from a guess.

The full list of questions and steps is in [START-HERE.md](START-HERE.md).

## Every week

1. In your manuscript, end each line that belongs on the screen with `(slide)` — or make it bold. Paste scripture with its reference at the end of the passage.
2. Give Claude the manuscript and say: **"Build this week's slides."**
3. Claude shows you **the words** for every slide. Tell it what to change.
4. Then it shows you **a short design plan**: the main picture it found in your sermon, how that picture changes from slide to slide, and one line per slide. Any short phrases it wants to add (like "From Bethlehem to Calvary") are listed for you to keep or strike.
5. When you approve, it builds the set, checks every slide (every word there, nothing too small), exports the clips and checks every file. The booth gets one folder: `out/sunday-pack/<message-name>/`.

Short on time? Say **"just the plain version this week"** and you get clean, readable slides in a few minutes instead.

To see what a custom set looks like, watch the clips in `samples/` and read `docs/examples/ADVENT-PEACE-WALKTHROUGH.md`.

Three promises the studio keeps:

- **Scripture is shown word for word** as it appears in your manuscript. It is never shortened and never looked up for you. Long passages are split across slides.
- **Your wording is kept.**
- **Nothing unreadable goes on screen.** If words would be too small for your room, the studio stops and asks for the text to be split instead of shrinking it.

## Sharing the studio with another church

Do not copy the folder as it is. Ask Claude to **"make a share copy"**, or run:

```bash
npm run share:build -- --out="../sermon-studio-share"
```

It writes a separate, clean folder and checks it. The copy leaves out:

- your church's settings (`church.config.json`; the other church makes its own), your sermon decks and slide plans
- `local-events/` and `public/local/` (private events, photos of people, artwork you bought)
- typefaces, photos and textures that were bought or downloaded under terms that do not allow passing them on

It also replaces your church's name, city and web address with placeholders, and stops with a list if anything identifying is left. Give people that folder, not this one.

Two things to tell whoever receives it:

- Remotion, the tool that draws the slides, has its own licence. Churches and other non-profits use it free; see https://remotion.dev/license.
- Follow your Bible translation's rules for displaying its text.

## Optional extras

These are for people comfortable going further; none are needed for Sunday slides.

- **PDF manuscripts:** install the free "poppler" tools (`brew install poppler` on a Mac) and Claude can read the PDF directly, including which lines are bold.
- **Custom, hand-designed slides** for special moments, photo backgrounds, print pieces and social graphics are described in `CLAUDE.md`.
- **AI-generated images** cost money per image and are off unless you turn them on. Claude will not use them without asking you.
