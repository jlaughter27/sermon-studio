---
name: sermon-week-kit
description: Everything around Sunday, built from the approved sermon slides and manuscript, including small-group guides, a five-day rewind devotional, family take-home sheets, fill-in-the-blank notes that match the slides, a prayer guide, a recap email, social images and captions, and YouTube chapters. Use right after a pastor approves this week's slides, or whenever they ask for handouts, devotionals, social posts or "the rest of the week".
---

# The sermon week kit

The slides are approved. Now offer the pastor the week around them. Everything comes from **their** manuscript and the approved slide plan (`manuscripts/<name>.plan.md`): their words, their points, their scripture. You are extending the sermon into the week, not writing a new one.

## 1. Ask, briefly

Ask in one short message, grouped, with sensible defaults, so the pastor can answer in a line ("1, 2, 4 and social; kids are K–5"). Only ask what you cannot work out yourself.

**Which of these would help this week?**
1. **Small-group guide**: icebreaker, the passage, observe → interpret → apply questions, prayer, leader notes. One letter page, two at most. Groups usually want it by Tuesday.
2. **Rewind devotional**: five short days, Tuesday to Saturday. Each day has a passage, about 150 words drawn from the sermon, one question and one prayer.
3. **Family take-home**: for which ages (preschool 3–5, K–2, grades 3–5, preteen)? One big idea and one memory verse, an activity, and table questions.
4. **Sermon notes with blanks**: the blanks are the words the slides reveal, so screen and paper match. A half-letter handout, an answer key, and paste-ready text for an app.
5. **Prayer guide**: one prompt per movement of the sermon.
6. **Recap email**: "In case you missed Sunday", a quote, one step for the week.
7. **Social images and captions**: which slides, and are the posts square, 4:5 or story size?
8. **YouTube or podcast notes**: description and chapters. Chapters need the service timings.
9. **Anything else**: a next-step or response card, a teaser for next week, large-print or Spanish copies.

**Also confirm, once per church** (save the answers so you never ask again):
- Which translation the sermon quotes, if it is not obvious, and the publisher's exact credit line for print.
- Any rules for kids' material: what the children's ministry does and does not include.
- Who receives each piece (small-group leaders, families, the comms volunteer), so the tone fits.

## 2. Start the files

```bash
npm run week:new -- --only=small-group,devotional,family,notes
```

This makes `manuscripts/<name>.week/`, with one Markdown file per piece from `manuscripts/week-templates/`, plus `style.json`. Set `style.json` to the series look: accent and ink colours from `src/bespoke/<name>/theme.tsx`.

## 3. Write each piece

Replace every `{{…}}` placeholder. The format is plain Markdown plus four studio marks:

- `> [SCRIPTURE Psalm 23:4 KJV]` followed by `> ` lines is a scripture block. **Copy the passage word for word from the approved plan.** The check compares it.
- `[[word]]` is a fill-in blank. In the notes it must be a word the slide reveals, so take blanks only from the slide's own words.
- `[lines: 3]` gives ruled writing lines, and `<<< page >>>` starts a new page.

**Faithfulness rules (never bend these):**
- **Scripture** comes only from the manuscript and plan, word for word. Never quote a verse from memory, never "fix" a translation, never fetch text. If a guide needs a passage the sermon did not read, ask the pastor to paste it.
- **The pastor's message is the source.** Every point, question and reflection should trace back to a line in the manuscript. No new doctrine, no outside illustrations or stories unless the pastor approves them, and no claims the sermon did not make.
- **Questions:** open, not yes/no. The observation questions point at the text; the interpretation questions point at a line of the sermon; the application questions end in one concrete step for this week.
- **Kids:** the big idea and memory verse are verbatim. Keep language concrete for the age band, and follow the church's kids-ministry rules. Ask if you do not know them.
- **Credit lines:** every printed piece that quotes a copyrighted translation carries that publisher's current credit line, copied from its permissions page. KJV is public domain in the US.
- **ESV:** Crossway's permissions page says ESV text may not be "used, accessed, or processed by any artificial intelligence (AI) system". Point this out once and let the church decide. If they choose to go ahead, set `"esvAiAcknowledged": true` in `church.config.json` and do not raise it again.

## 4. Check, print, look

```bash
npm run week:check
```

This checks:
- every scripture block, word for word against the plan;
- every blank in the notes, against the slides;
- credit lines;
- leftover placeholders.

Fix every ✗.

```bash
npm run week:pdf
```

This prints every handout to `out/week/<name>/` in the series typefaces. The notes also get an answer key. Add `-- --large-print` for 18 pt large-print copies. Look at the page-1 previews beside each PDF, and open the PDFs: nothing cut off, no orphaned headings, nothing awkward at page breaks.

**Social images:**

```bash
npm run week:social -- --slides=SP2-02,SP2-09 --sizes=4x5,story
```

These render the slides' own scenes at 1080×1350 and 1080×1920, so the posts match the wall. A scene designed for a wide wall can look sparse in portrait. Check every image, and give the key slides a portrait arrangement: read `width` and `height` from `useVideoConfig()` and restack. Text must still pass the size check (phone sizes apply automatically). Write the captions in `social-captions.md`: the slide's words exactly, at most two sentences of your own, and the translation after any scripture.

## 5. Hand over

Tell the pastor:
- what was made, and where (`out/week/<name>/`);
- who each piece is for, and when it is usually sent (guides by Tuesday, the devotional starting Tuesday, the recap email Monday or Tuesday);
- anything that needs their eyes: a quote you could not place, a translation question, kids' content.

Nothing here posts, emails or uploads anything. The church sends it.
