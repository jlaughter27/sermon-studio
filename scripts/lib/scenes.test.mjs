/**
 * Tests for custom builds: scene ids, and the check that every approved word is on screen.
 * Run with: npm test
 */
import test from "node:test";
import assert from "node:assert/strict";
import { firstMissingWord, sceneIdFor, wordsOnSlide, wordTokens } from "./scenes.mjs";
import { formatPlan, parsePlan } from "./manuscript.mjs";

test("a scene id is the slide number, so editing a slide's words keeps its scene", () => {
  assert.equal(sceneIdFor("SP2-07-The-valley-is-not-where-th"), "SP2-07");
  assert.equal(sceneIdFor("SP2-07-The-valley-is-different-now"), "SP2-07");
});

test("all the words, in order, with design words between them, pass", () => {
  const plan = "Jesus’ birth was the promise of peace, His death was the path to peace.";
  const onScreen = ["Jesus' birth was the", "PROMISE", "of peace,", "From Bethlehem to Calvary", "His death was the", "PATH", "to peace."];
  assert.equal(firstMissingWord(plan, onScreen), null);
});

test("a dropped, changed or reordered word is caught", () => {
  const plan = "The LORD is my shepherd; I shall not want.";
  assert.deepEqual(firstMissingWord(plan, ["The LORD is my shepherd; I shall want."]).word, "not");
  assert.equal(firstMissingWord(plan, ["The Lord is my guide; I shall not want."]).word, "shepherd");
  assert.ok(firstMissingWord(plan, ["I shall not want. The LORD is my shepherd;"]));
});

test("emphasis stars, curly apostrophes and punctuation do not count as differences", () => {
  assert.deepEqual(wordTokens("You are not *managing* your life — you’re *led.*"), ["you", "are", "not", "managing", "your", "life", "you're", "led"]);
  assert.equal(firstMissingWord("They are *behind you,* following.", ["They are behind you, following."]), null);
});

test("the words to check come from every field the plan fills", () => {
  const pieces = wordsOnSlide({
    layout: "bespoke-scene",
    kicker: "This week",
    points: [{ num: "1", title: "Listen", body: "for His voice first" }, { num: "2", title: "Rest", body: "Rest" }],
    leftTitle: "A hired hand",
    rightTitle: "The Shepherd",
  });
  assert.deepEqual(pieces.map((p) => p.field), ["kicker", "leftTitle", "rightTitle", "points[0].title", "points[0].body", "points[1].title"]);
});

test("a plan remembers that it is a custom build", () => {
  const plan = ["# Title: The Shepherd Who Stays", "# Build: custom", "", "[STATEMENT]", "You are being led."].join("\n");
  const parsed = parsePlan(plan, {});
  assert.equal(parsed.meta.build, "custom");
  assert.match(formatPlan(parsed, "rebuild"), /^# Build: custom$/m);
});
