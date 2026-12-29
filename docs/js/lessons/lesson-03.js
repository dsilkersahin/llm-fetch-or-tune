// Search: how does search find the right page?
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { isFound, pageText, searchAll } from "../lib/search.js";
import { slide } from "../motion.js";
import { player } from "../player.js";

export const METHODS = [
  { id: "keyword", name: "Keywords (BM25)" },
  { id: "meaning", name: "Meaning (embeddings)" },
  { id: "hybrid", name: "Both (hybrid)" },
];
export const EXAMPLES = ["q14", "q21", "q28", "q46", "q06"];
const BALANCE = 0.5;
const K = 3;

export const STEPS = [
  { question: "q14", method: null, caption: `The clinic's handbook has 12 pages. The <mark>yellow page</mark> has the answer. Can search find it?` },
  { question: "q14", method: "keyword", caption: `<strong>Keyword search</strong> looks for the same words. No page says "limping", but the Biscuit page says "dog". The wrong page comes first.` },
  { question: "q14", method: "meaning", caption: `<strong>Meaning search</strong> looks for similar ideas. It compares <strong>embeddings</strong>, and "limping" is close to "sore leg". The right page comes first.` },
  { question: "q21", method: "meaning", caption: `Now ask about a codename. Meaning search thinks "Compass" is a real compass. The wrong page comes first.` },
  { question: "q21", method: "keyword", caption: `Keyword search just looks for the word "Compass". The right page comes first.` },
  { question: "q21", method: "hybrid", caption: `Each search misses pages that the other one finds. So many systems use both. This is <strong>hybrid search</strong>.` },
];

export const lesson = {
  question: "How does search find the right page?",
  intro: `The LLM can only use a page that search finds for it.`,
  tryIt: `Pick a question, then switch between the three searches. Watch where the yellow page goes.`,
  remember: `Keywords find exact names. Meaning finds similar ideas. Use both.`,
  more: `
    <h3>What are these called?</h3>
    <p>The usual names are ${term("keyword-search", "keyword search")} (${term("bm25", "BM25")}),
    ${term("meaning-search", "meaning search")} (using ${term("embedding", "embeddings")}) and
    ${term("hybrid", "hybrid search")}.</p>
    <h3>Is using both always best?</h3>
    <p>No. For the limping dog, meaning search alone does better. Using both wins over many
    questions. This table counts how often the right page is in the first 3, for all 60 of our
    questions. "Two steps" means the answer needs two pages, which one search rarely finds.</p>
    <div id="scores"></div>
    <h3>What is simplified here?</h3>
    <p>The searches are real, but we wrote the word meanings by hand for about 200 words. A real model
    learns them from huge amounts of text, so its results would differ.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
  drawMore,
};

export function neededPages(question, pages) {
  return [...new Set(question.evidence.map((e) => pages.findIndex((page) => page.id === e.page)))];
}

// How many questions have all their pages in the first k results, per kind of question.
export function countFound(questions, pages, texts, dictionary, k, balance) {
  const rows = ["Uses the codename", "Everyday words", "Two steps"].map((name) =>
    ({ name, total: 0, keyword: 0, meaning: 0, hybrid: 0 }));
  for (const q of questions) {
    const row = q.kind === "two-step" ? rows[2] : q.wording === "codename" ? rows[0] : rows[1];
    const lists = searchAll(q.question, texts, dictionary, balance);
    row.total += 1;
    for (const { id } of METHODS) row[id] += isFound(lists[id], neededPages(q, pages), k) ? 1 : 0;
  }
  const all = { name: "All questions" };
  for (const key of ["total", "keyword", "meaning", "hybrid"]) all[key] = rows.reduce((sum, r) => sum + r[key], 0);
  return [...rows, all];
}

async function load() {
  const [{ pages }, { questions }, dictionary] = await Promise.all(
    ["handbook", "questions", "word-vectors"].map(loadData));
  return { pages, questions, dictionary, texts: pages.map(pageText) };
}

// The 12 pages as cards that move to their place in the results. Returns a function that
// shows one search and gives back the position of the right page.
function board(place, { pages, questions, dictionary, texts }) {
  place.innerHTML = `<p class="asked"></p><ol class="board">${pages.map((page) =>
    `<li data-key="${page.id}"><span class="position"></span><strong>${page.codename}</strong><span>${page.plain_name}</span></li>`).join("")}</ol>`;
  const list = place.querySelector("ol");
  const cards = [...list.children];

  return (id, method) => {
    const question = questions.find((q) => q.id === id);
    const [needed] = neededPages(question, pages);
    const found = method ? searchAll(question.question, texts, dictionary, BALANCE)[method].map((hit) => hit.page) : [];
    const order = [...found, ...pages.keys()].filter((page, i, all) => all.indexOf(page) === i);

    place.querySelector(".asked").textContent = `"${question.question}"`;
    slide(list, () => {
      order.forEach((page) => {
        const card = cards[page];
        const position = found.indexOf(page) + 1;
        card.querySelector(".position").textContent = position || "–";
        card.classList.toggle("needed", page === needed);
        card.classList.toggle("first", position === 1);
        list.append(card);
      });
      list.classList.toggle("unsorted", !method);
    });
    return found.indexOf(needed) + 1;
  };
}

async function drawFilm(place) {
  const data = await load();
  place.innerHTML = `<div class="steps"></div><div class="stage"></div>`;
  const show = board(place.querySelector(".stage"), data);
  player(place.querySelector(".steps"), STEPS, ({ question, method }) => show(question, method));
}

async function drawTry(place) {
  const data = await load();
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Question
        <select name="question">${EXAMPLES.map((id) =>
          `<option value="${id}">${data.questions.find((q) => q.id === id).question}</option>`).join("")}</select></label>
      <fieldset class="wide"><legend>Search by</legend>${METHODS.map(({ id, name }) =>
        `<label><input type="radio" name="method" value="${id}"${id === "keyword" ? " checked" : ""}> ${name}</label>`).join("")}</fieldset>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());
  const show = board(place.querySelector(".stage"), data);

  function update() {
    const position = show(form.question.value, form.method.value);
    const good = position > 0 && position <= K;
    place.querySelector(".result").innerHTML = `<strong class="${good ? "found" : "missed"}">${good ? "✓ Found." : "✗ Missed."}</strong>
      The right page is number ${position}. The LLM reads the top ${K} (k = ${K}).`;
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const { pages, questions, dictionary, texts } = await load();
  const rows = countFound(questions, pages, texts, dictionary, K, BALANCE);
  place.querySelector("#scores").innerHTML = `<table class="score">
    <thead><tr><th scope="col">Questions</th>${METHODS.map((m) => `<th scope="col">${m.name}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((row) => `<tr><th scope="row">${row.name}</th>${METHODS.map(({ id }) =>
      `<td>${row[id]}/${row.total}${bar(row[id] / row.total)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
