// Checks on the calculations behind lessons 1, 2 and 4.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkPage, chunkText, isWhole } from "../../docs/js/lib/chunk.js";
import { chances, followers, pickWord } from "../../docs/js/lib/nextword.js";
import { buildContext, evidenceState } from "../../docs/js/lib/prompt.js";

const source = [{ sentences: ["Go to the park.", "Go to the park.", "Run to the shop."], weight: 1 }];

test("next words are counted from the last two words", () => {
  assert.deepEqual(followers("Walk to the", source), [{ word: "park", count: 2 }, { word: "shop", count: 1 }]);
});

test("temperature 0 takes the top word, 1 keeps the counts, higher evens them out", () => {
  const chance = (t) => chances(followers("to the", source), t).map((o) => o.chance);
  assert.deepEqual(chance(0), [1, 0]);
  assert.ok(Math.abs(chance(1)[0] - 2 / 3) < 1e-12);
  assert.ok(chance(2)[0] < chance(1)[0] && chance(2)[0] > 0.5);
  assert.ok(Math.abs(chance(0.1).reduce((a, b) => a + b) - 1) < 1e-12);
});

test("picking a word follows the chances", () => {
  const options = [{ word: "a", chance: 0.7 }, { word: "b", chance: 0.3 }];
  assert.equal(pickWord(options, () => 0.69), "a");
  assert.equal(pickWord(options, () => 0.71), "b");
});

const page = { sections: [{ sentences: ["One two three."] }, { sentences: ["Four five six.", "Seven eight."] }] };
const cut = (size, overlapShare, atHeadings) => chunkPage(page, { size, overlapShare, atHeadings });

test("chunks have the right size, overlap and end", () => {
  assert.deepEqual(cut(4, 0, false).map(chunkText), ["One two three. Four", "five six. Seven eight."]);
  assert.deepEqual(cut(4, 0.5, false).map(chunkText),
    ["One two three. Four", "three. Four five six.", "five six. Seven eight."]);
});

test("cutting at headings never mixes sections, and wholeness is checked per chunk", () => {
  assert.deepEqual(cut(5, 0, true).map(chunkText), ["One two three.", "Four five six. Seven eight."]);
  assert.equal(isWhole("Four five six.", cut(4, 0, false)), false);
  assert.equal(isWhole("Four five six.", cut(5, 0, true)), true);
});

test("the budget cuts from the end, so order decides what is lost", () => {
  const chunks = [{ title: "A", text: "best fact here." }, { title: "B", text: "other text here." }];
  const state = (order, budget) => evidenceState("best fact here.", chunks, buildContext(chunks, order, budget));
  assert.equal(state("best-first", 4), "present");
  assert.equal(state("best-last", 4), "cut");
  assert.equal(state("best-last", 8), "present");
  assert.equal(evidenceState("missing.", chunks, buildContext(chunks, "best-first", 8)), "not-found");
});
