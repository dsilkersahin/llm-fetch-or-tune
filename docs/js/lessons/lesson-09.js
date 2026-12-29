// Search again: what if one search is not enough?
import { SEARCH_FILM, agentStory } from "../agent-film.js";
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { filmSteps, showFilm } from "../film-kit.js";
import { term } from "../glossary.js";
import { runAgent, twoStepPlan } from "../lib/agent.js";
import { sectionSearch } from "../lib/prompt.js";
import { traceCards, traceList } from "../trace.js";

export const EXAMPLES = ["q49", "q50", "q54", "q58"];
export const K = 3;

export const STEPS = filmSteps(SEARCH_FILM);

export const lesson = {
  question: "What if one search is not enough?",
  intro: `An agent can look at what it found, and then search again.`,
  tryIt: `Allow one search, then two. Watch the second search use a name from the first result.`,
  remember: `Plain RAG searches once. An agent searches until it has enough.`,
  more: `
    <h3>What are these called?</h3>
    <p>RAG with an ${term("agent", "agent")} is called agentic RAG. A question that needs several linked
    facts is a ${term("multi-hop", "multi-hop question")}. Each search is a
    ${term("tool-call", "tool call")}, and the record of all turns is a trace. The pattern of thinking, acting and
    looking at the result is known as ReAct.</p>
    <h3>Why not just raise k?</h3>
    <p>The question never names the second page, so search has no reason to rank it high. This table counts
    how many of our 12 two-step questions get both facts.</p>
    <div id="scores"></div>
    <h3>What does it cost?</h3>
    <p>More time and more text. Each turn is another call to the LLM, which reads everything collected so
    far once more. If most of your questions need one fact, plain RAG is faster and cheaper.</p>
    <h3>What is simplified here?</h3>
    <p>The searches are real, and use both keywords and embeddings. The decisions are scripted: we wrote
    the second search ourselves. A real LLM has to notice that something is missing and write that search,
    and it can get this wrong.</p>
    <h3>Can I use the film?</h3>
    <p>Yes, as a <a href="media/agentic-rag.gif">GIF of both agentic pages</a>.</p>`,
  drawFilm,
  drawTry,
  drawMore,
};

export function countAnswered(questions, pages, search, options) {
  return questions.filter((q) => runAgent(twoStepPlan(q, pages), search, options).answered).length;
}

async function load() {
  const [{ pages }, { questions }, dictionary] = await Promise.all(
    ["handbook", "questions", "word-vectors"].map(loadData));
  return { pages, dictionary, questions: questions.filter((q) => q.kind === "two-step"), search: sectionSearch(pages, dictionary) };
}

function cardsFor({ pages, questions, search }, id, maxSearches) {
  const question = questions.find((q) => q.id === id);
  const run = runAgent(twoStepPlan(question, pages), search, { k: K, maxSearches });
  return { run, cards: traceCards(question.question, run, question.answer) };
}

async function drawFilm(place) {
  showFilm(place, SEARCH_FILM, agentStory(await load()));
}

async function drawTry(place) {
  const data = await load();
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Question
        <select name="question">${EXAMPLES.map((id) =>
          `<option value="${id}">${data.questions.find((q) => q.id === id).question}</option>`).join("")}</select></label>
      <fieldset class="wide"><legend>Maximum searches</legend>
        <label><input type="radio" name="max" value="1" checked> 1 (plain RAG)</label>
        <label><input type="radio" name="max" value="2"> 2 (agent)</label></fieldset>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const { run, cards } = cardsFor(data, form.question.value, Number(form.max.value));
    const facts = run.searches.filter((turn) => turn.found).length;
    place.querySelector(".result").innerHTML = `<strong class="${run.answered ? "found" : "missed"}">${run.answered ? "✓" : "✗"}
      ${facts} of 2 facts found.</strong> The LLM read ${run.wordsRead} words.`;
    place.querySelector(".stage").innerHTML = traceList(cards);
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const { pages, questions, search } = await load();
  const cell = (options) => {
    const count = countAnswered(questions, pages, search, options);
    return `<td>${count}/${questions.length}${bar(count / questions.length)}</td>`;
  };
  // With one search, both facts have to be in the same results.
  const once = (k) => {
    const count = questions.filter((q) => {
      const hits = search(q.question).slice(0, k);
      return q.evidence.every((e) => hits.some((hit) => hit.text.includes(e.sentence)));
    }).length;
    return `<td>${count}/${questions.length}${bar(count / questions.length)}</td>`;
  };
  place.querySelector("#scores").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Chunks per search</th><th scope="col">One search</th><th scope="col">Two searches</th></tr></thead>
    <tbody>${[1, 3, 10].map((k) => `<tr><th scope="row">k = ${k}</th>${once(k)}${cell({ k, maxSearches: 2 })}</tr>`).join("")}</tbody></table>`;
}
