// Tuning search: can search learn your company's words?
import { board } from "../board.js";
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { isFound, neededPages, pageText, searchAll } from "../lib/search.js";
import { tuneVectors } from "../lib/train.js";
import { player } from "../player.js";

export const EPOCHS = [0, 1, 5, 10, 30, 100];
export const EXAMPLES = ["q05", "q21", "q13", "q01", "q03"];
const RATE = 3;
const K = 3;

export const STEPS = [
  { epochs: null, caption: `Our clinic says "Velcro" for itchy skin. An embedding model has only read everyday text, so it cannot know that.` },
  { epochs: 0, caption: `Search by meaning puts the right page in 6th place. With k = 3, the LLM never reads it.` },
  { epochs: 5, caption: `Now we train the <strong>embedding model</strong> on 24 other questions, each paired with its right page. Pairs move closer, and the rest move apart.` },
  { epochs: 100, caption: `After 100 epochs, the right page comes first. The model never saw this question in training.` },
];

export const lesson = {
  question: "Can search learn your company's words?",
  intro: `Yes. You can train the search model and leave the LLM alone.`,
  tryIt: `Add epochs and watch the yellow page move. Does training help every question?`,
  remember: `If search misses your own words, fix the search, not the LLM.`,
  more: `
    <h3>What are these called?</h3>
    <p>This is fine-tuning an ${term("embedding", "embedding model")}. Pulling pairs together and pushing others
    apart is contrastive learning.</p>
    <h3>Does it help on new questions?</h3>
    <p>This table uses 28 one-step test questions that were not in training. It counts how often the
    right page is in the top 3.</p>
    <div id="scores"></div>
    <h3>So do I need this?</h3>
    <p>Often not. ${term("hybrid", "Hybrid search")} was just as good here, without any training, because
    keywords already match the codenames. Try that first. Tuning helps most when people use different words
    from your documents, and you have real questions to train on.</p>
    <h3>What changes afterwards?</h3>
    <p>All embeddings. You have to embed every document again with the new model, or questions and
    documents no longer match.</p>
    <h3>What is simplified here?</h3>
    <p>The training is real, but the model is our small hand-made list of about 200 words. It cannot learn
    a word that is not on that list. One question to try even gets worse. A real model is far larger, and needs many
    more pairs.</p>`,
  drawFilm,
  drawTry,
  drawMore,
};

// The embedding model after each number of epochs. Each one continues from the one before.
export function tunedModels({ pages, questions, dictionary, texts }) {
  const pairs = questions.filter((q) => q.split === "train")
    .map((q) => ({ question: q.question, page: neededPages(q, pages)[0] }));
  const models = new Map();
  let model = dictionary;
  EPOCHS.forEach((epochs, i) => {
    model = tuneVectors(model, texts, pairs, { passes: epochs - (EPOCHS[i - 1] ?? 0), rate: RATE });
    models.set(epochs, model);
  });
  return models;
}

export const testQuestions = (questions) => questions.filter((q) => q.split === "test" && q.kind !== "two-step");

export function countTop({ pages, texts }, questions, model, method) {
  return questions.filter((q) => isFound(searchAll(q.question, texts, model, 0.5)[method], neededPages(q, pages), K)).length;
}

let loaded;
function load() {
  loaded ??= Promise.all(["handbook", "questions", "word-vectors"].map(loadData)).then(([{ pages }, { questions }, dictionary]) => {
    const data = { pages, questions, dictionary, texts: pages.map(pageText) };
    return { ...data, models: tunedModels(data) };
  });
  return loaded;
}

async function drawFilm(place) {
  const data = await load();
  place.innerHTML = `<div class="steps"></div><div class="stage"></div>`;
  const show = board(place.querySelector(".stage"), data);
  player(place.querySelector(".steps"), STEPS, ({ epochs }) =>
    show(EXAMPLES[0], epochs === null ? null : "meaning", data.models.get(epochs)));
}

async function drawTry(place) {
  const data = await load();
  const tests = testQuestions(data.questions);
  const scores = new Map(EPOCHS.map((epochs) => [epochs, countTop(data, tests, data.models.get(epochs), "meaning")]));
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Question
        <select name="question">${EXAMPLES.map((id) =>
          `<option value="${id}">${data.questions.find((q) => q.id === id).question}</option>`).join("")}</select></label>
      <label class="wide">Epochs: <output name="epochsText"></output>
        <input type="range" name="epochs" min="0" max="${EPOCHS.length - 1}" value="0"></label>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());
  const show = board(place.querySelector(".stage"), data);

  function update() {
    const epochs = EPOCHS[form.epochs.value];
    const position = show(form.question.value, "meaning", data.models.get(epochs));
    const good = position > 0 && position <= K;
    form.epochsText.value = epochs;
    form.epochs.setAttribute("aria-valuetext", epochs);
    place.querySelector(".result").innerHTML = `<strong class="${good ? "found" : "missed"}">${good ? "✓" : "✗"}
      ${position ? `The right page is number ${position}.` : "The right page is not found at all."}</strong>
      All ${tests.length} test questions: ${scores.get(epochs)} in the top ${K}.`;
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const data = await load();
  const tests = testQuestions(data.questions);
  const cell = (model, method) => {
    const count = countTop(data, tests, model, method);
    return `<td>${count}/${tests.length}${bar(count / tests.length)}</td>`;
  };
  place.querySelector("#scores").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Search</th><th scope="col">Before training</th><th scope="col">After 100 epochs</th></tr></thead>
    <tbody>${[["Embeddings", "meaning"], ["Hybrid", "hybrid"]].map(([name, method]) =>
      `<tr><th scope="row">${name}</th>${cell(data.models.get(0), method)}${cell(data.models.get(100), method)}</tr>`).join("")}</tbody></table>`;
}
