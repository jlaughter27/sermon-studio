# Manuscripts and slide plans

`npm run deck:from-manuscript` writes one **slide plan** here per message: `<name>.plan.md`.
A plan is the exact words on every slide, in order. Edit it in any text editor, then rebuild:

```bash
npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select
```

## Marking a manuscript

The manuscript itself can live anywhere on the computer; only the plans are written here. `sample-psalm-23.md` is a marked manuscript you can read as an example, and `sample-psalm-23.plan.md` is its plan after a few hand edits.

- End any line that belongs on the screen with `(slide)`, or make it **bold** (PDF manuscripts).
- Paste scripture with its reference at the end: `… be with all. Amen. Re 22:20–21.` Verse numbers inside the passage are removed from the screen and used for the small reference under each slide.
- Everything else is treated as speaking notes and stays off the screen.

## Plan format

```text
# Series: Advent
# Title: The End of the Story
# Translation: ESV
# Look: paper-ink / ember

[TITLE]
The End of the Story
kicker: Advent · Week One
script: Hope

[STATEMENT]
Hope is easy when you know the *end of the story.*

[SCRIPTURE Revelation 22:20–21]
(20) He who testifies to these things says, “Surely I am coming soon.” Amen. Come, Lord Jesus! (21) The grace of the Lord Jesus be with all. Amen.

[QUOTE G.K. Chesterton]
Hope “means hoping when things are hopeless, or it is no virtue at all.”

[QUESTION]
Whose voice do you replay at 2am?

[CONTRAST]
Optimism | picks a date
Hope | trusts his word

[POINTS When God seems quiet]
1. Remember | what He said
2. Wait | where hope is seen best
3. Live | like the city is coming

[BLANK]
```

- `*stars*` highlight words on statement slides.
- `tone: light` or `tone: dark` on a line under a tag changes that slide's background.
- The `# Translation:` line labels every passage. To label one passage differently, end its tag with the translation: `[SCRIPTURE John 3:16 KJV]`.
- `(20)` marks where verse 20 begins. Keep these markers so each slide shows the right verses.
- A passage too long for one slide is split across slides automatically, at sentence and clause breaks. No words are added or removed.
- To keep two sentences on one slide, put them in one block. To split them, make two blocks.
