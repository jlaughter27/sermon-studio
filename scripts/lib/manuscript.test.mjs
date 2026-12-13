/**
 * Tests for the manuscript reader. Run with: npm test
 * The promise under test: words go on screen exactly as written — never dropped, added or reordered.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanScreenText,
  findTrailingReference,
  formatPlan,
  formatReference,
  itemsFromParagraphs,
  lookupBook,
  packSentences,
  paragraphsFromText,
  parsePlan,
  parseReference,
  repairLigatures,
  slidesFromItems,
  smartQuotes,
  splitPassage,
  splitSentences,
  stripVerseNumbers,
} from "./manuscript.mjs";

const para = (text, extra = {}) => ({ text, bold: false, tinted: false, ...extra });

test("book names and abbreviations resolve to one canonical name", () => {
  assert.equal(lookupBook("Re"), "Revelation");
  assert.equal(lookupBook("Rev."), "Revelation");
  assert.equal(lookupBook("1 Co"), "1 Corinthians");
  assert.equal(lookupBook("Tt"), "Titus");
  assert.equal(lookupBook("Song of Solomon"), "Song of Solomon");
  assert.equal(lookupBook("Hope"), null);
});

test("a trailing reference is found even when glued to the last word", () => {
  const glued = findTrailingReference("who are zealous for good worksTt 2:13–14.");
  assert.deepEqual([glued.book, glued.chapter, glued.from, glued.to], ["Titus", 2, 13, 14]);
  assert.equal("who are zealous for good worksTt 2:13–14.".slice(0, glued.bodyEnd), "who are zealous for good works");

  const afterQuote = findTrailingReference("a decree of utter destruction.”Mal 4:5–6.");
  assert.equal(afterQuote.book, "Malachi");

  const numbered = findTrailingReference("Love is patient and kind. 1 Co 13:4");
  assert.deepEqual([numbered.book, numbered.from, numbered.to], ["1 Corinthians", 4, 4]);

  const withTranslation = findTrailingReference("For God so loved the world. John 3:16 (NIV)");
  assert.deepEqual([withTranslation.book, withTranslation.translation], ["John", "NIV"]);

  assert.equal(findTrailingReference("Whose voice do you replay at 2am?"), null);
  assert.equal(findTrailingReference("We met at 10:30."), null);
});

test("typed references parse, including chapter-only", () => {
  assert.deepEqual(parseReference("Revelation 22:20–21"), { book: "Revelation", chapter: 22, from: 20, to: 21, toChapter: null, translation: null });
  assert.deepEqual(parseReference("Ps 23"), { book: "Psalm", chapter: 23, from: null, to: null, toChapter: null, translation: null });
  assert.equal(parseReference("John 3:16-17 ESV").translation, "ESV");
  assert.equal(parseReference("John 3:16 New Living Translation").translation, "New Living Translation");
  assert.equal(formatReference(parseReference("John 3:16–4:2"), "ESV"), "John 3:16–4:2 ESV");
  assert.equal(formatReference({ label: "Somewhere in Isaiah" }, "ESV"), "Somewhere in Isaiah");
});

test("verse numbers are removed and nothing else", () => {
  const src = "20 He who testifies to these things says, “Surely I am coming soon.” Amen. Come, Lord Jesus! 21 The grace of the Lord Jesus be with all. Amen.";
  const { text, verseStarts } = stripVerseNumbers(src, 20, 21);
  assert.equal(text, "He who testifies to these things says, “Surely I am coming soon.” Amen. Come, Lord Jesus! The grace of the Lord Jesus be with all. Amen.");
  assert.deepEqual(verseStarts.map((v) => v.verse), [20, 21]);
  assert.equal(verseStarts[0].wordIndex, 0);
  assert.equal(text.split(" ")[verseStarts[1].wordIndex], "The");
});

test("a real number inside a verse is not mistaken for a verse number", () => {
  const { text } = stripVerseNumbers("11 full of large fish, 153 of them. 12 Jesus said to them, “Come.”", 11, 12);
  assert.equal(text, "full of large fish, 153 of them. Jesus said to them, “Come.”");
});

test("a passage whose first verse number was not typed still starts at that verse", () => {
  const { text, verseStarts } = stripVerseNumbers("And I saw the holy city. 3 And I heard a loud voice.", 2, 3);
  assert.equal(text, "And I saw the holy city. And I heard a loud voice.");
  assert.deepEqual(verseStarts, [{ verse: 2, wordIndex: 0 }, { verse: 3, wordIndex: 6 }]);
});

test("splitting a passage never changes its words", () => {
  const passage =
    "And I saw the holy city, new Jerusalem, coming down out of heaven from God, prepared as a bride adorned for her husband. And I heard a loud voice from the throne saying, “Behold, the dwelling place of God is with man. He will dwell with them, and they will be his people, and God himself will be with them as their God. He will wipe away every tear from their eyes, and death shall be no more, neither shall there be mourning, nor crying, nor pain anymore, for the former things have passed away.” And he who was seated on the throne said, “Behold, I am making all things new.”";
  for (const budget of [8, 12, 20, 28, 36, 40, 200]) {
    const parts = splitPassage(passage, budget);
    assert.equal(parts.map((p) => p.text).join(" "), passage, `budget ${budget}`);
    assert.equal(parts[0].firstWord, 0);
    assert.equal(parts[parts.length - 1].lastWord, passage.split(" ").length - 1);
  }
  const parts = splitPassage(passage, 40);
  assert.ok(parts.every((p) => p.text.split(" ").length <= 40));
  assert.ok(!parts.some((p) => /“Behold,$/.test(p.text)), "does not strand the start of a quotation");
});

test("a passage with no punctuation at all is still split without losing words", () => {
  const words = Array.from({ length: 50 }, (_, i) => `word${i}`).join(" ");
  const parts = splitPassage(words, 12);
  assert.equal(parts.map((p) => p.text).join(" "), words);
  assert.ok(parts.every((p) => p.text.split(" ").length <= 12));
});

test("sentences split without breaking initials or abbreviations", () => {
  assert.deepEqual(splitSentences("C.S. Lewis said it. He was right."), ["C.S. Lewis said it.", "He was right."]);
  assert.deepEqual(splitSentences("Dr. King had a dream. It lives."), ["Dr. King had a dream.", "It lives."]);
  assert.deepEqual(splitSentences("When God is quiet, another voice gets loud. Whose voice do you replay at 2am?"), [
    "When God is quiet, another voice gets loud.",
    "Whose voice do you replay at 2am?",
  ]);
  assert.deepEqual(packSentences(["One two.", "Three four.", "Five six seven."], 4), ["One two. Three four.", "Five six seven."]);
});

test("screen text clean-up keeps wording", () => {
  assert.equal(cleanScreenText("God can be trusted.(slide) "), "God can be trusted.");
  assert.equal(cleanScreenText("a new word.Some of you know"), "a new word. Some of you know");
  assert.equal(smartQuotes(`He said, 'Aim at Heaven' and "go".`), "He said, ‘Aim at Heaven’ and “go”.");
  assert.equal(smartQuotes("didn't can't"), "didn’t can’t");
});

test("letters a PDF copy dropped are restored only when unambiguous, and reported", () => {
  const notes = [];
  const out = repairLigatures("fi\nGod can be trusted to nish his story. You've hung on.\n", notes);
  if (notes.some((n) => n.includes("→"))) {
    assert.match(out, /finish his story/);
    assert.match(out, /You've hung on/);
  } else {
    // No system word list on this machine: the text is left as it is and the person is warned.
    assert.match(out, /nish his story/);
    assert.equal(notes.length, 1);
  }
  assert.equal(repairLigatures("Nothing wrong here.", []), "Nothing wrong here.");
});

test("a marked manuscript becomes statements, questions, quotes and scripture", () => {
  const paragraphs = [
    para("Welcome everyone, glad you are here."),
    para("Hope is easy when you know the end of the story.(slide)"),
    para("20 He who testifies says, “Surely I am coming soon.” 21 The grace of the Lord Jesus be with all. Amen. Re 22:20–21."),
    para("When God is quiet, another voice gets loud. Whose voice do you replay at 2am? (Slide)"),
    para('G.K. Chesterton: hope "means hoping when things are hopeless."(slide)'),
  ];
  const { items, stats } = itemsFromParagraphs(paragraphs, { translation: "ESV", maxStatementWords: 20 });
  assert.deepEqual(items.map((i) => i.type), ["STATEMENT", "SCRIPTURE", "STATEMENT", "QUESTION", "QUOTE"]);
  assert.equal(items[0].text, "Hope is easy when you know the end of the story.");
  assert.equal(items[1].text, "He who testifies says, “Surely I am coming soon.” The grace of the Lord Jesus be with all. Amen.");
  assert.equal(items[4].author, "G.K. Chesterton");
  assert.equal(stats.spokenOnly, 1);
});

test("bold paragraphs are the slides when there are no (slide) marks", () => {
  const { items } = itemsFromParagraphs([para("Speaking notes."), para("This goes on screen.", { bold: true })], {});
  assert.deepEqual(items, [{ type: "STATEMENT", text: "This goes on screen." }]);
});

test("a manuscript with no marks is refused, not guessed", () => {
  assert.throws(() => itemsFromParagraphs([para("Just notes."), para("More notes.")], {}), { code: "NO_SLIDE_MARKS" });
});

test("a plan written out and read back builds the same slides", () => {
  const paragraphs = [
    para("Optimism picks a date. Hope trusts his word even in the delay. How do you hope when God seems quiet? (slide)"),
    para("13 waiting for our blessed hope, the appearing of the glory of our great God and Savior Jesus Christ, 14 who gave himself for us to redeem us from all lawlessness and to purify for himself a people for his own possession who are zealous for good worksTt 2:13–14."),
  ];
  const { items, notes } = itemsFromParagraphs(paragraphs, { translation: "ESV", maxStatementWords: 12 });
  items.unshift({ type: "TITLE", text: "The End of the Story", kicker: "Advent", script: "Hope" });
  items.push({ type: "CONTRAST", left: { title: "Optimism", note: "picks a date" }, right: { title: "Hope", note: "trusts his word" } });
  items.push({ type: "POINTS", heading: "Three things", points: [{ title: "Remember", body: "what He said" }, { title: "Wait" }] });
  items.push({ type: "BLANK" });
  const plan = formatPlan({ meta: { series: "Advent", title: "The End of the Story", translation: "ESV" }, items, notes }, "rebuild");
  const back = parsePlan(plan);
  const before = slidesFromItems(items, { prefix: "T", maxScriptureWords: 20 }).map((s) => s.slide);
  const after = slidesFromItems(back.items, { prefix: "T", maxScriptureWords: 20 }).map((s) => s.slide);
  assert.deepEqual(after, before);
  assert.equal(back.meta.title, "The End of the Story");
  const scripture = before.filter((s) => s.layout === "kit-scripture");
  // Each slide names the verses it actually shows.
  assert.equal(scripture[0].reference, "Titus 2:13 ESV");
  assert.equal(scripture[scripture.length - 1].reference, "Titus 2:14 ESV");
  assert.ok(scripture.every((s) => s.body.split(" ").length <= 20));
});

test("the older tagged format still reads", () => {
  const { meta, items } = parsePlan("# Advent: The End of the Story\n\nHope is easy.\n\n[SCRIPTURE John 3:16]\nFor God so loved the world.\n\n> \"Aim at Heaven.\" — C.S. Lewis\n\n[BREATHE]\n");
  assert.deepEqual([meta.series, meta.title], ["Advent", "The End of the Story"]);
  assert.deepEqual(items.map((i) => i.type), ["STATEMENT", "SCRIPTURE", "QUOTE", "BLANK"]);
  assert.equal(items[2].author, "C.S. Lewis");
});

test("plain text without blank lines is split by guess and says so", () => {
  const notes = [];
  const text = [
    "Raise your hand if you've ever spoiled a movie for somebody. UC San Diego actually studied it and",
    "people enjoyed it more.",
    "Hope is easy when you know the end of the story.(slide)",
    "One scholar counted over 2000 prophecies in Scripture. God can be trusted to finish his story here and now",
    "always. (slide)",
  ].join("\n");
  const paragraphs = paragraphsFromText(text, notes);
  assert.ok(notes[0].startsWith("PARAGRAPH BREAKS WERE GUESSED"));
  assert.ok(paragraphs.some((p) => p.text === "Hope is easy when you know the end of the story.(slide)"));
});

test("a verse marker is preferred over a real number that equals the verse", () => {
  const { text } = stripVerseNumbers("11 They took up the 12 baskets that were left. 12 And those who ate were many.", 11, 12);
  assert.equal(text, "They took up the 12 baskets that were left. And those who ate were many.");
});

test("a heading with a colon is a statement, not a quote", () => {
  const { items } = itemsFromParagraphs([para("Big Idea: God finishes what he starts.(slide)"), para("Remember: he keeps his word.(slide)"), para('Tim Keller: "The gospel is this."(slide)'), para("Jesus said it is finished.(slide)")], {});
  assert.deepEqual(items.map((i) => i.type), ["STATEMENT", "STATEMENT", "QUOTE", "STATEMENT"]);
  assert.equal(items[0].text, "Big Idea: God finishes what he starts.");
  assert.equal(items[2].author, "Tim Keller");
});

test("references in brackets, before a closing quote, across chapters, or chapter-only are found", () => {
  const bracket = findTrailingReference("For God so loved the world. (John 3:16)");
  assert.equal("For God so loved the world. (John 3:16)".slice(0, bracket.bodyEnd), "For God so loved the world.");
  assert.equal(findTrailingReference("“The Lord is my shepherd. Psalm 23:1.”").book, "Psalm");
  const dashed = "…have eternal life. — John 3:16";
  assert.equal(dashed.slice(0, findTrailingReference(dashed).bodyEnd), "…have eternal life.");
  const cross = findTrailingReference("In the beginning was the Word. John 1:50–2:2.");
  assert.deepEqual([cross.chapter, cross.from, cross.toChapter, cross.to], [1, 50, 2, 2]);
  const chapter = findTrailingReference("The Lord is my shepherd; I shall not want. Psalm 23.");
  assert.deepEqual([chapter.book, chapter.chapter, chapter.from], ["Psalm", 23, null]);
  assert.equal(findTrailingReference("By then the time is 3:16."), null, "a lower-case word is never a book");
  assert.equal(findTrailingReference("The answer is 40."), null);
});

test("a passage typed without verse numbers keeps its whole reference on every slide", () => {
  const passage = "For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life. For God did not send his Son into the world to condemn the world, but in order that the world might be saved through him. John 3:16–17.";
  const { items, notes } = itemsFromParagraphs([para("A line.(slide)"), para(passage)], { translation: "ESV" });
  const slides = slidesFromItems(items, { prefix: "T", maxScriptureWords: 26 }).map((s) => s.slide).filter((s) => s.layout === "kit-scripture");
  assert.equal(slides.length, 2);
  assert.ok(slides.every((s) => s.reference === "John 3:16–17 ESV"));
  assert.ok(notes.some((n) => n.startsWith("Treated as scripture because it ends with John 3:16–17")));
});

test("only the first verse number found is not enough to label each slide", () => {
  const { verseStarts } = stripVerseNumbers("16 For God so loved the world. For God did not send his Son. Whoever believes is not condemned.", 16, 18);
  assert.deepEqual(verseStarts, []);
});

test("a speaking note that ends with a citation is not shown as scripture", () => {
  const { items, notes, stats } = itemsFromParagraphs(
    [para("On screen.(slide)"), para("Let's read John 3:16."), para("John 3:16"), para("This is what Paul is getting at when he writes to the church in Romans 8:28.")],
    {}
  );
  assert.deepEqual(items.map((i) => i.type), ["STATEMENT"]);
  assert.equal(stats.spokenOnly, 3);
  assert.equal(notes.filter((n) => n.includes("left off the screen") || n.includes("line of its own")).length, 3);
});

test("a (slide) mark in its own paragraph marks the paragraph before it", () => {
  const { items } = itemsFromParagraphs([para("Notes."), para("God finishes his story."), para("(slide)"), para("More notes.")], {});
  assert.deepEqual(items, [{ type: "STATEMENT", text: "God finishes his story." }]);
});

test("only a named person's quoted words are attributed to them", () => {
  const { items } = itemsFromParagraphs(
    [
      para("Then Jesus said, 'Follow me.' And they did.(slide)"),
      para("Tim Keller said, 'The gospel is this.' Do you believe that?(slide)"),
      para("He said nothing at all.(slide)"),
    ],
    {}
  );
  assert.deepEqual(items.map((i) => [i.type, i.author ?? null]), [
    ["STATEMENT", null],
    ["QUOTE", "Tim Keller"],
    ["QUESTION", null],
    ["STATEMENT", null],
  ]);
  // The "Tim Keller said," lead-in is dropped (with a note) because his name is the attribution.
  assert.equal(items[1].text, "‘The gospel is this.’");
});

test("a quote keeps the manuscript's capitalisation", () => {
  const { items, notes } = itemsFromParagraphs([para('G.K. Chesterton: hope "means hoping when things are hopeless."(slide)')], {});
  assert.equal(items[0].text, "hope “means hoping when things are hopeless.”");
  assert.ok(notes.some((n) => n.includes("starts with a small letter")));
});

test("the plan parser never drops what was typed under a tag", () => {
  const plan = [
    "# Title: Test",
    "",
    "[STATEMENT]",
    "#1 priority: love God.",
    "Script: the first chapter matters.",
    "",
    "[CONTRAST]",
    "Law | demands | always",
    "Grace | gives",
    "",
    "Still here after the contrast.",
    "",
    "> Faith — Hope — Love — Paul Tripp",
    "",
    "[SCRIPTURE John 3:16]",
    "(16) For God so loved (3) the world.",
    "",
    "[POINTS Five things]",
    "1. One",
    "2. Two",
    "3. Three",
    "4. Four",
    "5. Five",
  ].join("\n");
  const { items, notes } = parsePlan(plan);
  assert.equal(items[0].text, "#1 priority: love God. Script: the first chapter matters.");
  assert.deepEqual(items[1].left, { title: "Law", note: "demands | always" });
  assert.equal(items[2].text, "Still here after the contrast.");
  assert.deepEqual([items[3].text, items[3].author], ["Faith — Hope — Love", "Paul Tripp"]);
  assert.equal(items[4].text, "For God so loved (3) the world.");
  assert.deepEqual(notes, []);
  const points = slidesFromItems(items, { prefix: "T" }).map((s) => s.slide).filter((s) => s.layout === "kit-points");
  assert.deepEqual(points.map((s) => s.points.map((p) => p.num)), [["1", "2", "3"], ["4", "5"]]);
});

test("a plan problem is reported, not hidden", () => {
  const { items, notes } = parsePlan("[SCRIPTURE John 3:16]\n\n[CONTRAST]\nOnly one side\n\n[SCRIPTURE the middle of Isaiah]\nComfort, comfort my people.\n");
  assert.equal(notes.length, 3);
  assert.equal(items.length, 1);
  assert.equal(slidesFromItems(items, { prefix: "T" })[0].slide.reference, "the middle of Isaiah");
});

test("a manuscript line such as [Question] is not mistaken for a slide plan", async () => {
  const { isPlanText } = await import("./manuscript.mjs");
  assert.equal(isPlanText("Intro\n[Question]\nWhat now?"), false);
  assert.equal(isPlanText("[QUESTION]\nWhat now?"), true);
});

test("the plan's Translation line labels every passage, and a tag can override it for one", () => {
  const plan = [
    "# Title: Light",
    "# Translation: KJV",
    "",
    "[SCRIPTURE John 1:1]",
    "(1) In the beginning was the Word, and the Word was with God, and the Word was God.",
    "",
    "[SCRIPTURE John 1:5 ESV]",
    "(5) The light shines in the darkness, and the darkness has not overcome it.",
  ].join("\n");
  const parsed = parsePlan(plan, { translation: "NIV" });
  const passages = parsed.items.filter((item) => item.type === "SCRIPTURE");
  assert.deepEqual(passages.map((item) => item.translation), ["KJV", "ESV"]);

  // Changing only the header line must change the label: the written plan keeps the label out of
  // the tag unless that one passage differs.
  const written = formatPlan(parsed, "npm run deck:from-manuscript -- plan.md --select");
  assert.match(written, /^\[SCRIPTURE John 1:1\]$/m);
  assert.match(written, /^\[SCRIPTURE John 1:5 ESV\]$/m);
  const relabelled = parsePlan(written.replace("# Translation: KJV", "# Translation: NKJV"), { translation: "NIV" });
  assert.deepEqual(relabelled.items.filter((item) => item.type === "SCRIPTURE").map((item) => item.translation), ["NKJV", "ESV"]);
});

test("a quote's 'Name wrote,' lead-in is not shown twice, and the change is reported", () => {
  const result = itemsFromParagraphs(
    [{ text: "Charles Spurgeon wrote, “The sweetest word of the whole is that monosyllable, ‘My.’” (slide)", bold: false, tinted: false }],
    { translation: "KJV", maxStatementWords: 20 }
  );
  const quote = result.items.find((item) => item.type === "QUOTE");
  assert.equal(quote.author, "Charles Spurgeon");
  assert.equal(quote.text, "“The sweetest word of the whole is that monosyllable, ‘My.’”");
  assert.ok(result.notes.some((n) => n.includes("Charles Spurgeon wrote,")));
});
