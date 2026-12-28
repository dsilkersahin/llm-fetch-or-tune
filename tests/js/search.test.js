// Checks on the search calculations. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { bm25 } from "../../docs/js/lib/bm25.js";
import { isFound, mergeByRank, rank } from "../../docs/js/lib/search.js";
import { words } from "../../docs/js/lib/text.js";
import { cosine, textVector } from "../../docs/js/lib/vectors.js";

test("words keeps form numbers whole and drops common words", () => {
  assert.deepEqual(words("Fill in form B-14 for the pet's T-shirt"), ["fill", "form", "b-14", "pet", "t-shirt"]);
});

test("BM25 matches a value worked out by hand", () => {
  // "cat" is on 1 of 2 pages, both one word long: ln(1 + 1.5 / 1.5) * 1 = ln 2.
  const [first, second] = bm25("cat", ["cat", "dog"]);
  assert.ok(Math.abs(first.score - Math.log(2)) < 1e-12);
  assert.equal(second.score, 0);
});

test("BM25 gives rare words more weight than common ones", () => {
  const scores = bm25("cat dog", ["cat fish", "dog fish", "dog bird"]);
  assert.ok(scores[0].score > scores[1].score);
});

test("cosine compares direction, not length", () => {
  assert.ok(Math.abs(cosine([1, 1], [5, 5]) - 1) < 1e-12);
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.equal(cosine([0, 0], [1, 1]), 0);
});

test("a text vector is the average of its known words", () => {
  const dictionary = { concepts: ["a", "b"], words: { cat: { a: 1 }, dog: { b: 1 } } };
  assert.deepEqual(textVector("cat dog zebra", dictionary), [0.5, 0.5]);
});

test("merging uses positions, and each end of the balance gives one list back", () => {
  const keyword = rank([3, 2, 1]);
  const meaning = rank([1, 2, 3]);
  const order = (balance) => mergeByRank(keyword, meaning, balance).map((hit) => hit.page);
  assert.deepEqual(order(0), [0, 1, 2]);
  assert.deepEqual(order(1), [2, 1, 0]);
  const top = mergeByRank(keyword, keyword, 0.5)[0];
  assert.ok(Math.abs(top.score - 1 / 61) < 1e-12);
});

test("found needs every page, not just one", () => {
  const list = rank([3, 2, 1]);
  assert.equal(isFound(list, [0, 2], 2), false);
  assert.equal(isFound(list, [0, 2], 3), true);
});
