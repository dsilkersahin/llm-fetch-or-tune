// Checks that lesson text, data files and figures agree with each other.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LESSONS } from "../../docs/js/lessons/index.js";
import { EXAMPLES, STEPS, countFound, neededPages } from "../../docs/js/lessons/lesson-03.js";
import { PHRASES, STEPS as WORD_STEPS, nextWords, tenTries } from "../../docs/js/lessons/lesson-01.js";
import { COMPARED as CUTS, FILM_FACT, STEPS as CHUNK_STEPS, factList, summary } from "../../docs/js/lessons/lesson-02.js";
import { BUDGET, COMPARED as PROMPTS, EXAMPLES as PROMPT_EXAMPLES, STEPS as PROMPT_STEPS, countEvidence, followEvidence, searchEveryQuestion } from "../../docs/js/lessons/lesson-04.js";
import { chunkPage, isWhole } from "../../docs/js/lib/chunk.js";
import { sectionChunks } from "../../docs/js/lib/prompt.js";
import { pageText, searchAll } from "../../docs/js/lib/search.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../../docs/data/${name}.json`, import.meta.url), "utf8"));
const glossary = load("glossary");
const { groups, sources, settings } = load("settings");
const { pages } = load("handbook");
const { questions } = load("questions");
const dictionary = load("word-vectors");
const texts = pages.map(pageText);
const PARTS = ["question", "intro", "tryIt", "remember", "more"];

for (const { n } of LESSONS.filter((l) => l.ready)) {
  const file = `../../docs/js/lessons/lesson-${String(n).padStart(2, "0")}.js`;
  const { lesson, STEPS: steps } = await import(file);
  const html = PARTS.map((part) => lesson[part]).join(" ");
  const plain = (text) => text.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean);

  test(`lesson ${n} has all its parts`, () => {
    for (const part of PARTS) assert.ok(lesson[part].trim(), part);
  });

  test(`lesson ${n} is short enough to read in 5 minutes with time to play`, () => {
    assert.ok(plain(html).length <= 650, `${plain(html).length} words`);
  });

  test(`page ${n} keeps everything outside "Learn more" very short`, () => {
    const visible = `${lesson.question} ${lesson.intro} ${lesson.tryIt} ${lesson.remember}`;
    assert.ok(plain(visible).length <= 70);
  });

  test(`page ${n} has short captions`, () => {
    for (const { caption } of steps) assert.ok(plain(caption).length <= 30, caption);
  });

  test(`lesson ${n} only uses terms that are in the glossary`, () => {
    for (const [, id] of html.matchAll(/data-term="([^"]+)"/g)) assert.ok(glossary[id], id);
  });
}

test("each setting belongs to a real group, lesson and source", () => {
  assert.equal(new Set(settings.map((s) => s.id)).size, settings.length);
  for (const s of settings) {
    assert.ok(groups.some((g) => g.id === s.group), s.id);
    assert.ok(LESSONS.some((l) => l.n === s.lesson), s.id);
    assert.ok(s.source === null || sources[s.source], s.id);
    for (const key of ["name", "up", "down", "wrong", "first"]) assert.ok(s[key], `${s.id} ${key}`);
  }
});

test("word vectors only use concepts from the list", () => {
  for (const [word, vector] of Object.entries(dictionary.words)) {
    for (const concept of Object.keys(vector)) assert.ok(dictionary.concepts.includes(concept), word);
  }
});

// The claims below are printed in lesson 3. If the data changes, these fail.
const position = (id, method) => {
  const q = questions.find((item) => item.id === id);
  const list = searchAll(q.question, texts, dictionary, 0.5)[method];
  return list.findIndex((hit) => hit.page === neededPages(q, pages)[0]) + 1;
};

test("lesson 1: without the page the right word has no chance; with it, it comes first", () => {
  const general = load("general-text").sentences;
  const page = pages.find((p) => p.id === "biscuit").sections.flatMap((s) => s.sentences);
  for (const { text, right } of PHRASES) {
    for (const temperature of [0, 0.1, 1, 2]) {
      assert.ok(!nextWords(text, temperature, general).some((o) => o.word === right), text);
      const [first, second] = nextWords(text, temperature, general, page);
      assert.equal(first.word, right);
      if (temperature > 0) assert.ok(second.chance > 0);
    }
  }
  assert.equal(nextWords(PHRASES[0].text, 0, general)[0].word, "waiting");
  assert.equal(general.length, 20);

  // Each step of the moving picture.
  const { text, right } = PHRASES[0];
  const correct = WORD_STEPS.map(({ temperature, reads }) => {
    const tries = tenTries(nextWords(text, temperature, general, reads && page));
    return { right: tries.filter((word) => word === right).length, different: new Set(tries).size };
  });
  assert.deepEqual(correct[1], { right: 0, different: 1 });
  assert.equal(correct[2].right, 0);
  assert.ok(correct[2].different >= 3);
  assert.ok(correct[3].right > 5 && correct[3].right < 10);
  assert.equal(correct[4].right, 10);
});

test("lesson 2: the fact counts in the text are true", () => {
  const facts = factList(questions);
  const score = (size, overlapShare, atHeadings) => summary(pages, facts, { size, overlapShare, atHeadings });
  assert.equal(facts.length, 71);
  assert.equal(score(20, 0, false).whole, 42);
  assert.equal(score(20, 0.2, false).whole, 57);
  assert.equal(score(40, 0, true).whole, 71);
  assert.equal(score(40, 0, true).repeated, 0);
  const average = facts.reduce((sum, f) => sum + f.sentence.split(" ").length, 0) / facts.length;
  assert.equal(Math.round(average), 9);
  assert.deepEqual(CUTS.map((options) => summary(pages, facts, options).whole), [42, 57, 66, 71]);

  // Each step of the moving picture.
  const page = pages.find((p) => p.id === "biscuit");
  assert.ok(facts.some((f) => f.sentence === FILM_FACT));
  const cuts = CHUNK_STEPS.map(({ options }) => chunkPage(page, options));
  assert.equal(cuts[0].length, 1);
  assert.deepEqual(cuts.map((chunks) => isWhole(FILM_FACT, chunks)), [true, false, true, true, true]);
  const pieces = cuts[1].filter((chunk) => chunk.words.some((w) => w.sentence === FILM_FACT));
  assert.equal(pieces.length, 2);
  assert.equal(cuts[4].length, page.sections.length);
  assert.ok(cuts[4].every((chunk) => chunk.repeated === 0));
});

test("lesson 4: the evidence counts in the text are true", () => {
  const results = searchEveryQuestion(questions, sectionChunks(pages), dictionary);
  const counts = PROMPTS.map((options) => countEvidence(questions, results, { ...options, budget: BUDGET }));
  assert.deepEqual(counts.map(({ one }) => one.present), [41, 38, 42, 1]);
  assert.ok(counts.every(({ one, two }) => one.total === 48 && two.total === 12 && two.found === 0));

  const state = (id, k, order) =>
    followEvidence(questions.find((q) => q.id === id), results.get(id), { k, order, budget: BUDGET }).states[0];
  // Each step of the moving picture.
  assert.deepEqual(PROMPT_STEPS.map((s) => state(s.question, s.k, s.order)),
    ["present", "present", "cut", "present", "not-found"]);
  // The question to try first does lose its evidence, and one example is never found.
  assert.equal(state(PROMPT_EXAMPLES[0], 3, "best-last"), "present");
  assert.equal(state(PROMPT_EXAMPLES[0], 10, "best-last"), "cut");
  assert.equal(state("q01", 10, "best-first"), "not-found");
  for (const id of PROMPT_EXAMPLES) assert.equal(questions.find((q) => q.id === id).evidence.length, 1);
});

test("search: each step of the moving picture is true", () => {
  const spoken = (word) => pages.filter((p) => new RegExp(`\\b${word}\\b`, "i").test(pageText(p))).map((p) => p.id);
  assert.deepEqual(spoken("limping"), []);
  assert.deepEqual(spoken("dog"), ["biscuit"]);
  const right = STEPS.map(({ question, method }) => method && position(question, method) === 1);
  assert.deepEqual(right, [null, false, true, false, true, true]);
  const first = searchAll(questions.find((q) => q.id === "q14").question, texts, dictionary, 0.5).keyword[0];
  assert.equal(pages[first.page].id, "biscuit");
});

test("search: every question to try has one right page, and using both is not always best", () => {
  for (const id of EXAMPLES) assert.equal(neededPages(questions.find((q) => q.id === id), pages).length, 1);
  assert.ok(position("q14", "hybrid") > position("q14", "meaning"));
});

test("lesson 3: what it says about the scores is true", () => {
  const [codename, everyday, twoStep, all] = countFound(questions, pages, texts, dictionary, 3, 0.5);
  assert.equal(all.total, 60);
  assert.equal(codename.total, 24);
  assert.equal(codename.keyword, 24);
  assert.ok(codename.meaning < codename.keyword);
  assert.ok(everyday.meaning > everyday.keyword);
  assert.ok(all.hybrid > all.keyword && all.hybrid > all.meaning);
  assert.ok(twoStep.hybrid <= 1);
  const [, , twoStepAtFive] = countFound(questions, pages, texts, dictionary, 5, 0.5);
  assert.ok(Math.max(twoStepAtFive.keyword, twoStepAtFive.meaning, twoStepAtFive.hybrid) <= 3);
});

test("every page loads files that exist", () => {
  for (const page of ["index", "lesson", "settings", "glossary"]) {
    const html = readFileSync(new URL(`../../docs/${page}.html`, import.meta.url), "utf8");
    assert.match(html, /Not veterinary advice/);
    for (const [, path] of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) {
      assert.ok(existsSync(new URL(`../../docs/${path}`, import.meta.url)), path);
    }
  }
});
