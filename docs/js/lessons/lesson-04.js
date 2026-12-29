// Prompt: what does the LLM really read?
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { INSTRUCTION, buildContext, evidenceState, sectionChunks } from "../lib/prompt.js";
import { searchAll } from "../lib/search.js";
import { slide } from "../motion.js";
import { player } from "../player.js";

// Found first, second, fifth and eighth, and one that is not in the first ten.
export const EXAMPLES = ["q21", "q14", "q28", "q03", "q01"];
export const BUDGET = 100;

export const STEPS = [
  { question: "q21", k: 1, order: "best-first", caption: `This is a <strong>prompt</strong>: everything the LLM reads. It holds an instruction, what search found, and the question. The <mark>yellow sentence</mark> has the answer.` },
  { question: "q21", k: 5, order: "best-first", caption: `Now we add more search results. But there is only room for 100 words of them. The LLM never sees the crossed-out text.` },
  { question: "q21", k: 5, order: "best-last", caption: `Some systems put the best result last, next to the question. Here the weaker results fill the space, and the answer is cut off.` },
  { question: "q21", k: 3, order: "best-last", caption: `Use fewer results, and there is room for the answer again.` },
  { question: "q01", k: 3, order: "best-first", caption: `This time there is no yellow sentence. Search did not find it. More room will not help: we have to fix the search.` },
];

// The settings compared in "Learn more".
export const COMPARED = [
  { name: "3 results, best first", k: 3, order: "best-first" },
  { name: "3 results, best last", k: 3, order: "best-last" },
  { name: "10 results, best first", k: 10, order: "best-first" },
  { name: "10 results, best last", k: 10, order: "best-last" },
];

export const lesson = {
  question: "What does the LLM really read?",
  intro: `Only the prompt. If the answer is not in there, the LLM cannot look it up.`,
  tryIt: `Put the best result last, then add more results. When does the yellow sentence get crossed out?`,
  remember: `Wrong answer? Read the prompt before you blame the LLM.`,
  more: `
    <h3>What are these called?</h3>
    <p>The sentence that proves the answer is the ${term("evidence", "evidence")}. The number of search
    results in the ${term("prompt", "prompt")} is called ${term("k", "k")}. You can read more about k in the
    <a href="settings.html#k">Settings guide</a>.</p>
    <h3>Where can the evidence get lost?</h3>
    <p>In two places. If search did not find it, fix the search or the ${term("chunk", "chunks")}. If it was
    found and then cut, use fewer results, make more room, or put the best result first.</p>
    <h3>How often does it get lost?</h3>
    <p>This table counts our 48 one-step questions, with room for 100 words. The 12 two-step questions
    fail with all of these settings, because one search does not find both sentences.</p>
    <div id="scores"></div>
    <h3>If the evidence is there, is the answer right?</h3>
    <p>Not always. One study found that LLMs used facts in the middle of a long prompt less well than facts
    at the start or end (<a href="https://arxiv.org/abs/2307.03172">Lost in the Middle</a>).</p>
    <h3>What is simplified here?</h3>
    <p>Real prompts have far more room, counted in ${term("token", "tokens")}. We only check whether the
    evidence is in the prompt. No LLM is answering on this page.</p>`,
  drawFilm,
  drawTry,
  drawMore,
};

// Search all sections for every question, using both keywords and meaning.
export function searchEveryQuestion(questions, chunks, dictionary) {
  const texts = chunks.map((chunk) => `${chunk.title}: ${chunk.text}`);
  return new Map(questions.map((q) =>
    [q.id, searchAll(q.question, texts, dictionary, 0.5).hybrid.map((hit) => chunks[hit.page])]));
}

export function followEvidence(question, ranked, { k, order, budget }) {
  const chunks = ranked.slice(0, k);
  const context = buildContext(chunks, order, budget);
  const states = question.evidence.map((e) => evidenceState(e.sentence, chunks, context));
  return { context, states };
}

export function countEvidence(questions, results, options) {
  const rows = { one: { total: 0, found: 0, present: 0 }, two: { total: 0, found: 0, present: 0 } };
  for (const q of questions) {
    const row = q.kind === "two-step" ? rows.two : rows.one;
    const { states } = followEvidence(q, results.get(q.id), options);
    row.total += 1;
    row.found += states.every((s) => s !== "not-found") ? 1 : 0;
    row.present += states.every((s) => s === "present") ? 1 : 0;
  }
  return rows;
}

async function load() {
  const [{ pages }, { questions }, dictionary] = await Promise.all(
    ["handbook", "questions", "word-vectors"].map(loadData));
  return { questions, results: searchEveryQuestion(questions, sectionChunks(pages), dictionary) };
}

// The whole prompt as one sheet of paper. Returns a function that shows one setting and
// gives back what happened to the evidence.
function sheet(place, { questions, results }) {
  place.innerHTML = `<div class="prompt"></div>`;
  const paper = place.firstElementChild;

  return ({ question: id, k, order }) => {
    const question = questions.find((q) => q.id === id);
    const [{ sentence }] = question.evidence;
    const { context, states } = followEvidence(question, results.get(id), { k, order, budget: BUDGET });
    const highlight = (text) => text.replace(sentence, `<mark>${sentence}</mark>`);
    const crossed = (text) => text && ` <del><span class="hidden">Cut off: </span>${highlight(text)}</del>`;

    slide(paper, () => {
      paper.innerHTML = `<p data-key="instruction">${INSTRUCTION}</p>
        ${context.map(({ title, kept, cut }) => `<p class="part" data-key="${title}">${highlight(kept)}${crossed(cut)}</p>`).join("")}
        <p data-key="question"><strong>Question:</strong> ${question.question}</p>`;
    });
    return states[0];
  };
}

async function drawFilm(place) {
  const data = await load();
  place.innerHTML = `<div class="steps"></div><div class="stage"></div>`;
  const show = sheet(place.querySelector(".stage"), data);
  player(place.querySelector(".steps"), STEPS, show);
}

const RESULTS = {
  "present": `<strong class="found">✓ In the prompt.</strong> The LLM can read the answer.`,
  "cut": `<strong class="missed">✗ Cut off.</strong> Search found the answer, but there was no room for it.`,
  "not-found": `<strong class="missed">✗ Not found.</strong> The answer is not in these search results.`,
};

async function drawTry(place) {
  const data = await load();
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Question
        <select name="question">${EXAMPLES.map((id) =>
          `<option value="${id}">${data.questions.find((q) => q.id === id).question}</option>`).join("")}</select></label>
      <label>Search results used: <output name="kText"></output>
        <input type="range" name="k" min="1" max="10" value="3"></label>
      <fieldset><legend>Best result</legend>
        <label><input type="radio" name="order" value="best-first" checked> First</label>
        <label><input type="radio" name="order" value="best-last"> Last</label></fieldset>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());
  const show = sheet(place.querySelector(".stage"), data);

  function update() {
    const state = show({ question: form.question.value, k: Number(form.k.value), order: form.order.value });
    form.kText.value = form.k.value;
    place.querySelector(".result").innerHTML = RESULTS[state];
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const { questions, results } = await load();
  place.querySelector("#scores").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Setting</th><th scope="col">Found by search</th><th scope="col">In the prompt</th></tr></thead>
    <tbody>${COMPARED.map(({ name, ...options }) => {
      const { found, present, total } = countEvidence(questions, results, { ...options, budget: BUDGET }).one;
      const cell = (count) => `<td>${count}/${total}${bar(count / total)}</td>`;
      return `<tr><th scope="row">${name}</th>${cell(found)}${cell(present)}</tr>`;
    }).join("")}</tbody></table>`;
}
