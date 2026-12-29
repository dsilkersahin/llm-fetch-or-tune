// When a fact changes: which methods keep up? All results come from our own test.
import { bar } from "../charts.js";
import { FACT_FILM, FILM_QUESTION, factStory } from "../choosing-film.js";
import { loadData } from "../data.js";
import { filmSteps, showFilm } from "../film-kit.js";
import { term } from "../glossary.js";

export const STEPS = filmSteps(FACT_FILM);
const MARKS = { right: "✓ Right", old: "✗ Old answer", unknown: "– Does not know", wrong: "✗ Wrong" };
const KINDS = { changed: "Facts that change", "one-step": "Facts that stay the same", "two-step": "Two-step questions" };

export const lesson = {
  question: "Which methods keep up when a fact changes?",
  intro: `We asked one small LLM the same 36 questions in five ways, then changed 10 facts and asked again.`,
  tryIt: `Pick a question and change the handbook. Who notices?`,
  remember: `Look up facts that change. A trained model keeps the old ones until you train it again.`,
  more: `
    <h3>What are all the results?</h3>
    <div id="results"></div>
    <p>The range is a 95% interval: with other questions of this kind, the score could be anywhere in it. We
    trained the two fine-tuned systems three times and show the average.</p>
    <h3>Why did the agent not do better?</h3>
    <p>It never searched twice. We used <a href="https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct">a small model</a>
    with 1.5 billion weights, and it always answered after the first search. So it got none of the 8
    ${term("multi-hop", "two-step questions")} right, and it took about five times as long as RAG. This says little
    about agents with a stronger model.</p>
    <h3>Why was RAG not perfect?</h3>
    <p>Search was the limit. It found all the evidence for 24 of the 36 questions. The other 12 are the
    8 two-step questions and 4 in everyday words. RAG got 23 right both times.</p>
    <h3>Did fine-tuning learn anything?</h3>
    <p>Yes, but not much: about a quarter of the answers, against none for the plain LLM. It did
    best on questions that name the type of visit. It also stopped saying "I do not know", and guessed instead.</p>
    <h3>Is RAG with fine-tuning better than RAG?</h3>
    <p>We cannot tell. It was right about as often. When search failed, it more often said that it did not
    know, but it sometimes said so when the answer was there.</p>
    <h3>Is this test fair?</h3>
    <p>We chose all settings before we saw the test questions. A program marked the answers, and we read them
    too. One agent answer counts as right although it lists three visits and does not choose. But this is one
    small model, one invented handbook and 36 questions. Your results can differ, so test your own.</p>`,
  drawFilm,
  drawTry,
  drawMore,
};

async function drawFilm(place) {
  const [handbook, results] = await Promise.all(["handbook", "results"].map(loadData));
  showFilm(place, FACT_FILM, factStory({ handbook, results }));
}

const safe = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

async function drawTry(place) {
  const { questions, systems } = await loadData("results");
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Question <select name="question">${Object.entries(KINDS).map(([kind, name]) => `<optgroup label="${name}">${
        questions.filter((q) => q.kind === kind).map((q) => `<option value="${q.id}"${q.id === FILM_QUESTION ? " selected" : ""}>${q.question}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <label>Handbook <select name="version"><option value="1">Version 1 (old)</option><option value="2">Version 2 (new)</option></select></label>
    </form>
    <p class="result" role="status"></p>
    <table class="score plain"><thead><tr><th scope="col">System</th><th scope="col">Its answer</th><th scope="col">Mark</th></tr></thead><tbody></tbody></table>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const q = questions.find((item) => item.id === form.question.value);
    const version = form.version.value;
    const same = q.answers[1] === q.answers[2];
    place.querySelector(".result").innerHTML = `Right answer: <strong>${q.answers[version]}</strong>.
      ${same ? "This fact is the same in both versions." : version === "2" ? `It was: ${q.answers[1]}.` : ""}`;
    place.querySelector("tbody").innerHTML = systems.map(({ id, name }) => {
      const runs = q.replies[id][version];
      const [{ text, mark }] = runs;
      const right = runs.filter((run) => run.mark === "right").length;
      return `<tr><th scope="row">${name}</th><td>${safe(text)}</td><td class="${mark === "right" ? "found" : mark === "unknown" ? "" : "missed"}">${MARKS[mark]}${
        runs.length > 1 ? `<small>First of ${runs.length} runs. Right in ${right}.</small>` : ""}</td></tr>`;
    }).join("");
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const { systems } = await loadData("results");
  const percent = (share) => `${Math.round(share * 100)}%`;
  const cell = ({ right, interval }) => `<td>${percent(right)}${bar(right)}${right ? `<small>${interval.map(percent).join(" to ")}</small>` : ""}</td>`;
  place.querySelector("#results").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Right answers</th><th scope="col">Before the change</th><th scope="col">After the change</th></tr></thead>
    <tbody>${systems.map(({ name, versions }) => `<tr><th scope="row">${name}</th>${cell(versions[1])}${cell(versions[2])}</tr>`).join("")}</tbody></table>`;
}
