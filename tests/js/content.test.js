// Checks that lesson text, data files and figures agree with each other.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LESSONS } from "../../docs/js/lessons/index.js";
import { EXAMPLES, STEPS, countFound } from "../../docs/js/lessons/lesson-03.js";
import { PHRASES, STEPS as WORD_STEPS, nextWords, tenTries } from "../../docs/js/lessons/lesson-01.js";
import { COMPARED as CUTS, FILM_FACT, STEPS as CHUNK_STEPS, factList, summary } from "../../docs/js/lessons/lesson-02.js";
import { BUDGET, COMPARED as PROMPTS, EXAMPLES as PROMPT_EXAMPLES, STEPS as PROMPT_STEPS, countEvidence, followEvidence, searchEveryQuestion } from "../../docs/js/lessons/lesson-04.js";
import { chunkPage, isWhole } from "../../docs/js/lib/chunk.js";
import { sectionSearch } from "../../docs/js/lib/prompt.js";
import { MISSING, runAgent } from "../../docs/js/lib/agent.js";
import { runPipeline } from "../../docs/js/lib/pipeline.js";
import { AGENT_FILM, SEARCH_FILM, STOP_FILM, agentStory } from "../../docs/js/agent-film.js";
import { frame } from "../../docs/js/film-kit.js";
import { RAG_FILM, filmStory } from "../../docs/js/pipeline-film.js";
import { BIG, TUNING_FILM, tuningStory } from "../../docs/js/tuning-film.js";
import { CHOOSE_FILM, FACT_FILM, factStory } from "../../docs/js/choosing-film.js";
import { ADVICE, suggest } from "../../docs/js/lessons/lesson-11.js";
import { trainingMemory } from "../../docs/js/lib/memory.js";
import { EXAMPLES as AGENT_EXAMPLES, countAnswered } from "../../docs/js/lessons/lesson-09.js";
import * as lora from "../../docs/js/lessons/lesson-05.js";
import * as fitting from "../../docs/js/lessons/lesson-06.js";
import * as merging from "../../docs/js/lessons/lesson-07.js";
import * as tuning from "../../docs/js/lessons/lesson-08.js";
import { distance } from "../../docs/js/lib/train.js";
import { examples } from "../../docs/js/lessons/lesson-12.js";
import { EXAMPLES as PIPE_EXAMPLES, START } from "../../docs/js/lessons/lesson-13.js";
import { neededPages, pageText, searchAll } from "../../docs/js/lib/search.js";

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
  const results = searchEveryQuestion(questions, pages, dictionary);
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

function drawsCleanly(film, story) {
  film.scenes.forEach((scene, i) => {
    for (const s of [0, 0.3, 1, scene.seconds / 2, scene.seconds]) assert.doesNotMatch(frame(film, story, i, s, { withCaption: true }), /NaN|undefined|\[object/, scene.name);
  });
}

test("agentic films: they draw, and the searches show what the captions say", () => {
  const story = agentStory({ pages, questions, dictionary });
  for (const film of [SEARCH_FILM, STOP_FILM, AGENT_FILM]) drawsCleanly(film, story);
  assert.ok(story.run.answered && story.run.searches.length === 2 && story.run.searches.every((turn) => turn.found));
  assert.equal(story.lost.searches.length, 4);
  assert.equal(story.lost.wordsRead, 906);
  assert.equal(new Set(story.lost.searches.map((turn) => turn.hits.map((hit) => hit.title).join())).size, 1);
});

test("fine-tuning film: it draws, and the numbers in it are right", () => {
  const { models } = load("models");
  const run = load("training-run");
  drawsCleanly(TUNING_FILM, tuningStory({ questions, models, run }));
  assert.equal(run.losses.length, 10);
  assert.ok(run.losses.at(-1) < run.losses[0]);
  const [ours, big] = [models.find((m) => m.ours), models.find((m) => m.name === BIG)];
  assert.equal(Math.round((run.trained_numbers / (ours.billion * 1e9)) * 100), 1);
  assert.equal(trainingMemory(ours.billion, "lora").toFixed(1), "4.0");
  assert.deepEqual(["full", "lora", "qlora"].map((method) => trainingMemory(big.billion, method) <= 24), [false, false, true]);
});

test("whole pipeline: the film shows the real result, and fits its own claims", () => {
  const story = filmStory({ pages, questions, dictionary });
  assert.equal(pages.length, 12);
  assert.equal(story.chunks.length, 60);
  assert.equal(story.asked.length, 23);
  assert.equal(story.top.findIndex((hit) => hit.i === story.target), 1);
  drawsCleanly(RAG_FILM, story);
});

test("whole pipeline: the start works, and each stage can lose the fact", () => {
  const run = ({ id, guesses }, change = {}) =>
    runPipeline({ pages, dictionary, question: questions.find((q) => q.id === id), guesses }, { ...START, ...change });
  const [limping] = PIPE_EXAMPLES;
  assert.equal(run(limping).right, 10);
  const loses = (state, changes) => assert.ok(changes.some((change) => run(limping, change).state === state), state);
  loses("split", [10, 15, 20].map((size) => ({ size, atHeadings: false })));
  loses("not-found", [{ k: 1 }]);
  loses("cut", [{ k: 10, order: "best-last" }]);
  const hot = run(limping, { temperature: 2 });
  assert.ok(hot.state === "present" && hot.right < 10);
  // Every question can be answered with some setting, and a missing fact is never answered right.
  for (const example of PIPE_EXAMPLES) {
    assert.ok(["keyword", "meaning", "hybrid"].some((method) => run(example, { method, k: 5, budget: 300 }).right === 10), example.id);
    assert.equal(run(example, { size: 10, atHeadings: false, k: 1, budget: 40 }).state === "present", run(example, { size: 10, atHeadings: false, k: 1, budget: 40 }).right > 0);
  }
});

test("search again: one search is never enough, two are", () => {
  const search = sectionSearch(pages, dictionary);
  const twoStep = questions.filter((q) => q.kind === "two-step");
  assert.equal(twoStep.length, 12);
  assert.equal(countAnswered(twoStep, pages, search, { k: 3, maxSearches: 1 }), 0);
  assert.equal(countAnswered(twoStep, pages, search, { k: 3, maxSearches: 2 }), 12);
  for (const q of twoStep) {
    const hits = search(q.question).slice(0, 10);
    assert.ok(!q.evidence.every((e) => hits.some((hit) => hit.text.includes(e.sentence))), q.id);
  }
  for (const id of AGENT_EXAMPLES) assert.ok(twoStep.some((q) => q.id === id));
});

test("know when to stop: the limit, the circles and the cost are true", () => {
  const search = sectionSearch(pages, dictionary);
  const run = (plan, maxSearches, stopWhenStuck) => runAgent(plan, search, { k: 3, maxSearches, stopWhenStuck });
  const [one, two] = examples(questions, pages);
  assert.ok(run(one.plan, 1).answered && !run(two.plan, 1).answered && run(two.plan, 2).answered);
  assert.ok(run(two.plan, 10, true).answered);
  assert.doesNotMatch(pages.map(pageText).join(" "), /price|cost|fee\b|pay\b/i);

  const { searches, answered } = run(MISSING.plan, 4);
  assert.ok(!answered && searches.length === 4);
  assert.deepEqual(searches.map((turn) => turn.query === searches[2].query), [false, false, true, true]);
  assert.equal(searches[3].isNew, false);
  const added = searches.map((turn, i) => turn.wordsRead - (searches[i - 1]?.wordsRead ?? 0));
  assert.ok(added.every((words, i) => i === 0 || words > added[i - 1]));
  assert.ok(run(MISSING.plan, 10, true).searches.length < 10);
});

test("LoRA: r = 3 is the smallest add-on that copies the change", () => {
  const off = [1, 2, 3, 4, 6].map((r) => {
    const { change, learned } = lora.learn(r);
    return distance(learned, change);
  });
  assert.ok(off[0] > off[1] && off[1] > lora.GOOD_ENOUGH);
  assert.ok(off.slice(2).every((value) => value < 0.01));
  assert.equal(lora.learn(lora.FILM_R).trained, 72);
  assert.equal(2 * 1536 * 16, 49152);
  assert.equal(Math.round((49152 / 1536 ** 2) * 100), 2);
});

test("learning or memorising: the curve does what the captions say", () => {
  const at = (epoch) => fitting.train(0.1)[epoch];
  assert.ok(at(10).fresh < at(0).fresh / 3);
  assert.ok(at(1000).training < 0.001);
  assert.ok(at(1000).fresh > at(10).fresh * 2);
  assert.ok(fitting.train(1.5)[3].training > fitting.train(1.5)[0].training);
  assert.ok(fitting.train(0.1).every((h) => h.model.length === 12));
  assert.equal(fitting.verdict(0.1, 10), "good");
  assert.equal(fitting.verdict(0.1, 1000), "memorised");
  assert.equal(fitting.verdict(0.01, 3), "early");
  assert.equal(fitting.verdict(1.5, 10), "unstable");
  for (const rate of [0.01, 0.1, 0.5]) for (const h of fitting.train(rate)) assert.ok(Number.isFinite(h.fresh));
});

test("merging: fewer bits and rounding twice both add error", () => {
  const model = merging.parts();
  const off = (bits, order) => distance(merging.shrink(model, bits, order), model.merged);
  for (const order of ["merge-first", "round-first"]) {
    for (let i = 1; i < merging.BITS.length; i += 1) assert.ok(off(merging.BITS[i], order) > off(merging.BITS[i - 1], order));
  }
  for (const bits of merging.BITS) assert.ok(off(bits, "round-first") > off(bits, "merge-first"));
  assert.ok(off(4, "merge-first") < merging.GOOD_ENOUGH && off(3, "merge-first") > merging.GOOD_ENOUGH);
});

test("tuning search: the scores, the film and the warning are true", () => {
  const data = { pages, questions, dictionary, texts };
  const models = tuning.tunedModels(data);
  const tests = tuning.testQuestions(questions);
  const count = (epochs, method) => tuning.countTop(data, tests, models.get(epochs), method);
  assert.equal(tests.length, 28);
  assert.equal(questions.filter((q) => q.split === "train").length, 24);
  assert.deepEqual([count(0, "meaning"), count(100, "meaning"), count(0, "hybrid")], [23, 26, 26]);
  const place = (id, epochs) => {
    const q = questions.find((item) => item.id === id);
    return searchAll(q.question, texts, models.get(epochs), 0.5).meaning.findIndex((hit) => hit.page === neededPages(q, pages)[0]) + 1;
  };
  assert.deepEqual([place("q05", 0), place("q05", 100)], [6, 1]);
  assert.ok(place("q05", 5) < 6);
  assert.ok(place("q03", 0) > 0 && place("q03", 100) === 0);
  for (const id of tuning.EXAMPLES) assert.ok(tests.some((q) => q.id === id), id);
});

test("when a fact changes: the film and the text say what the results say", () => {
  const results = load("results");
  const story = factStory({ handbook: load("handbook"), results });
  drawsCleanly(FACT_FILM, story);
  assert.match(story.change.old, /Samir/);
  assert.match(story.change.new, /Hana/);
  assert.match(story.question.replies.rag[2][0].text, /Hana/);
  assert.ok(story.question.replies.tuned[2].every((run) => run.mark === "old"));

  const system = Object.fromEntries(results.systems.map((s) => [s.id, s.versions]));
  assert.equal(results.questions.length, 36);
  assert.equal(results.questions.filter((q) => q.kind === "changed").length, 10);
  assert.equal(results.questions.filter((q) => q.kind === "two-step").length, 8);
  assert.equal(system.tuned[2].kinds.changed.right, 0);
  assert.ok(system.tuned[2].kinds.changed.old > 0);
  for (const id of ["rag", "rag_tuned", "agent"]) {
    assert.ok(system[id][2].kinds.changed.right >= 0.9, id);
    // Clearly better than remembering, and too close to each other to call.
    assert.ok(system[id][2].interval[0] > system.tuned[2].interval[1], id);
    assert.ok(system[id][2].interval[0] < system.rag[2].right && system[id][2].interval[1] > system.rag[2].right, id);
    assert.equal(system[id][2].evidence_found, 24);
  }
  assert.ok([1, 2].every((v) => system.agent[v].searches === 1 && system.agent[v].kinds["two-step"].right === 0));
  assert.equal(Math.round(system.agent[2].seconds / system.rag[2].seconds), 5);
  assert.deepEqual([system.rag[1].right_by_run, system.rag[2].right_by_run], [[23], [23]]);
  assert.ok(Math.abs(system.tuned[1].right - 0.25) < 0.02 && system.plain[1].right === 0);
  assert.ok(Object.values(system.tuned[1].kinds).every((kind) => kind.unknown === 0));
});

test("which one do I need: every set of answers gives a sensible plan", () => {
  drawsCleanly(CHOOSE_FILM, {});
  for (const problem of ["facts", "style", "both"]) for (const text of ["long", "short"]) for (const steps of ["one", "many"]) for (const prompted of ["yes", "no"]) {
    const plan = suggest({ problem, text, steps, prompted });
    assert.ok(plan.length && plan.every((id) => ADVICE[id]));
    assert.equal(plan[0] === "prompt", prompted === "no");
    assert.equal(plan.includes("tune"), problem !== "facts");
    assert.equal(plan.some((id) => ["rag", "agent", "context"].includes(id)), problem !== "style");
  }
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
