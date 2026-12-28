// Checks that lesson text, data files and figures agree with each other.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LESSONS } from "../../docs/js/lessons/index.js";
import { EXAMPLES, countFound, neededPages } from "../../docs/js/lessons/lesson-03.js";
import { pageText, searchAll } from "../../docs/js/lib/search.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../../docs/data/${name}.json`, import.meta.url), "utf8"));
const glossary = load("glossary");
const { groups, sources, settings } = load("settings");
const { pages } = load("handbook");
const { questions } = load("questions");
const dictionary = load("word-vectors");
const texts = pages.map(pageText);
const PARTS = ["situation", "tryIt", "whatHappened", "leavesOut", "realLife"];

for (const { n } of LESSONS.filter((l) => l.ready)) {
  const file = `../../docs/js/lessons/lesson-${String(n).padStart(2, "0")}.js`;
  const { lesson } = await import(file);
  const quizzes = [lesson.guess, lesson.check];
  const html = [...PARTS.map((part) => lesson[part]),
    ...quizzes.flatMap((q) => [q.question, ...q.options.flatMap((o) => [o.text, o.why])])].join(" ");

  test(`lesson ${n} has all its parts and one right answer per question`, () => {
    for (const part of PARTS) assert.ok(lesson[part].trim(), part);
    for (const quiz of quizzes) assert.equal(quiz.options.filter((o) => o.right).length, 1);
  });

  test(`lesson ${n} is short enough to read in 5 minutes with time to play`, () => {
    const count = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    assert.ok(count <= 650, `${count} words`);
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

test("lesson 3: the limping question, where hybrid loses to meaning", () => {
  assert.equal(EXAMPLES[0], "q14");
  assert.ok(!texts.join(" ").toLowerCase().includes("limping"));
  assert.equal(position("q14", "meaning"), 1);
  assert.ok(position("q14", "hybrid") > 3);
  assert.ok(position("q14", "keyword") > 3);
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
