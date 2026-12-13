---
name: sunday-deck
description: The quick plain version of this week's slides (Paper & Ink template kit), for a short week, a guest speaker, or when the pastor asks for "just the plain version". For the usual weekly build, use custom-sermon-build instead. Also covers changing wording, order or splits on an existing plain deck.
---

# The quick plain version of this week's slides

The studio's main weekly job is a custom set (`custom-sermon-build`). Use this skill only when the person asks for the plain version, or there is no time for a custom set. Say which one you are building.

The procedure with every command is `docs/START-HERE.md` section 6. Keep the seven rules in section 5 — above all: scripture and the preacher's wording are never changed, shortened or looked up.

## Order of work

1. **Check setup.** If `church.config.json` still has example values or no test was run on the real screen, do the `setup-church` skill first.
2. **Build from the manuscript.**
   `npm run deck:from-manuscript -- "<file>" --series="…" --title="…" --select`
   Ask for the series name and message title if the file name does not make them obvious. Add `--look=ember|midnight|forest|plum` when a new series starts.
3. **Read what it printed.** Every "PLEASE CHECK" note is something to confirm with the preacher or against the manuscript. Open the contact sheet (`out/qa/<name>/fit-sheet.jpg`) and look at every slide yourself: words complete, nothing cut off, reference under each passage.
4. **Get approval.** Show the preacher the slide list and the contact sheet. Ask specifically about anything that was split into several slides.
5. **Apply changes in the plan, not in code.** Edit `manuscripts/<name>.plan.md`, then rebuild with
   `npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select`
   Repeat 3–5 until the preacher says it is right.
6. **Export.** `npm run export:sunday` (it runs the deck check first). If it ends with ✗, fix the cause and run it again. Do not hand over a pack with failed clips, and do not use `--skip-lint`, `--overwrite` or any other override to get past a check unless the person has understood the reason and said yes.
7. **Motion check.** `npm run qa:motion` — pass warnings on as notes, not blockers.
8. **Hand over.** Tell the person the folder (`out/sunday-pack/<name>/`), how many clips, and how the booth should play them (it is written on `SUNDAY-CUE-SHEET.html`).

## When the manuscript has no marks

If the reader says it cannot tell which lines belong on the screen, do not invent them silently. Read the manuscript, propose the on-screen lines to the preacher (their main statements, every scripture passage in full, quotes, questions for the room), and once they agree, write `manuscripts/<name>.plan.md` by hand in the format described in `manuscripts/README.md`. Scripture text must be copied from the manuscript exactly.

## Custom, one-off slides

The automatic slides use the shared "Paper & Ink" kit (`src/kits/paper-ink/`). A hand-designed slide for a special moment is a `bespoke-scene` (see `CLAUDE.md`). Any text it shows must still pass `npm run deck:fit` and stay inside the safe area.
