// Know when to stop: when should an agent stop looking?
import { STOP_FILM, agentStory } from "../agent-film.js";
import { loadData } from "../data.js";
import { filmSteps, showFilm } from "../film-kit.js";
import { term } from "../glossary.js";
import { MISSING, runAgent, twoStepPlan } from "../lib/agent.js";
import { sectionSearch } from "../lib/prompt.js";
import { traceCards, traceList } from "../trace.js";

export const K = 3;
const ONE = "q21";
const TWO = "q49";

export const STEPS = filmSteps(STOP_FILM);

export const lesson = {
  question: "When should an agent stop looking?",
  intro: `Too early, and it misses a fact. Too late, and it wastes time and money.`,
  tryIt: `Find a limit that answers the first two questions. Then see what the third one costs.`,
  remember: `Give every agent a limit, and let it say "I could not find it".`,
  more: `
    <h3>What are these called?</h3>
    <p>The limit is often called max iterations or max steps. Reading text costs
    ${term("token", "tokens")}, and you pay for the tokens in every turn.</p>
    <h3>Which limit should I use?</h3>
    <p>Start just above the number of steps your hardest real question needs. Then read the traces of
    questions that hit the limit. If they were close to an answer, raise it. If they went in circles,
    a higher limit only costs more.</p>
    <h3>What else can stop an agent?</h3>
    <p>Stop when a search brings back nothing new, when the same query comes twice, or when a time or token
    budget runs out. Use one of these <em>and</em> a fixed limit, because an agent can also keep finding new text
    that does not help.</p>
    <h3>What is simplified here?</h3>
    <p>The searches and word counts are real. The decisions and the reworded queries are scripted. We
    count only the words that go in, not the words the LLM writes. Many services also charge less for
    text that was sent before (prompt caching).</p>
    <h3>Can I use the film?</h3>
    <p>Yes, as a <a href="media/agentic-rag.gif">GIF of both agentic pages</a>.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
};

async function load() {
  const [{ pages }, { questions }, dictionary] = await Promise.all(
    ["handbook", "questions", "word-vectors"].map(loadData));
  return { pages, questions, dictionary, search: sectionSearch(pages, dictionary) };
}

export function examples(questions, pages) {
  const [one, two] = [ONE, TWO].map((id) => questions.find((q) => q.id === id));
  return [
    { name: "One fact", question: one.question, answer: one.answer, plan: [{ query: one.question, goal: one.evidence[0].sentence }] },
    { name: "Two facts", question: two.question, answer: two.answer, plan: twoStepPlan(two, pages) },
    { name: "Not in the handbook", ...MISSING },
  ];
}

async function drawFilm(place) {
  showFilm(place, STOP_FILM, agentStory(await load()));
}

async function drawTry(place) {
  const { pages, questions, search } = await load();
  const all = examples(questions, pages);
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Question
        <select name="question">${all.map((e, i) => `<option value="${i}">${e.name}: ${e.question}</option>`).join("")}</select></label>
      <label>Maximum searches: <output name="maxText"></output>
        <input type="range" name="max" min="1" max="10" value="1"></label>
      <label class="tick"><input type="checkbox" name="stuck"> Also stop when a search finds nothing new</label>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const example = all[form.question.value];
    const run = runAgent(example.plan, search, { k: K, maxSearches: Number(form.max.value), stopWhenStuck: form.stuck.checked });
    form.maxText.value = form.max.value;
    const count = run.searches.length;
    place.querySelector(".result").innerHTML = `<strong class="${run.answered ? "found" : "missed"}">${run.answered ? "✓ Answered" : "✗ Not answered"}
      after ${count} ${count === 1 ? "search" : "searches"}.</strong> The LLM read ${run.wordsRead} words.`;
    place.querySelector(".stage").innerHTML = traceList(traceCards(example.question, run, example.answer));
  }
  form.addEventListener("input", update);
  update();
}
