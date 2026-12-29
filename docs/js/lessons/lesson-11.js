// Which one do I need? A few questions that lead to a suggestion.
import { CHOOSE_FILM } from "../choosing-film.js";
import { filmSteps, showFilm } from "../film-kit.js";
import { term } from "../glossary.js";

export const STEPS = filmSteps(CHOOSE_FILM);

export const lesson = {
  question: "Where should I start?",
  intro: `With the simplest thing that could work. Go further only when your own test questions still fail.`,
  tryIt: `Think of your own project and answer four questions.`,
  remember: `Look up facts. Train behaviour. Try the prompt first.`,
  more: `
    <h3>How do I know that I need the next step?</h3>
    <p>Write 20 to 50 real questions with the right answers. Run them after every change. For each wrong answer, ask:
    was the ${term("evidence", "evidence")} in the prompt? If not, fix the search. If it was, fix the prompt, or
    try a stronger model.</p>
    <h3>When should I not use RAG?</h3>
    <p>When all your text fits easily in the ${term("context-window", "context window")}. Then put it all in the prompt.
    It costs more tokens for each question, but search cannot miss anything.</p>
    <h3>When is fine-tuning a bad idea?</h3>
    <p>When facts change often, when people need to see the source of an answer, or when you have only a few good
    examples. In <a href="lesson.html?n=10">our own test</a>, fine-tuning alone never gave a changed fact.</p>
    <h3>When is an agent a bad idea?</h3>
    <p>When one search is enough. Every extra search adds time and cost. In our test, a small model never used
    its second search, so try a stronger one.</p>
    <h3>Can I combine them?</h3>
    <p>Yes. A common mix is RAG for the facts and ${term("fine-tuning", "fine-tuning")} for the style. Add one at a time,
    so you can see what helped.</p>
    <h3>How sure is this advice?</h3>
    <p>It is a starting point, not a rule. The four questions leave out privacy, speed and budget.</p>`,
  drawFilm: (place) => showFilm(place, CHOOSE_FILM, {}),
  drawTry,
};

export const ADVICE = {
  prompt: ["Write a better prompt", "Give clear instructions and a few good examples."],
  context: ["Put all your text in the prompt", "It is short enough, so you need no search."],
  rag: ["RAG", "Search your documents, and let the LLM read what was found."],
  agent: ["Agentic RAG", "Start with plain RAG, then let the LLM search again. Set a limit on searches."],
  tune: ["Fine-tuning with LoRA", "Collect good examples of the style or format you want."],
};

// What to try, in order.
export function suggest({ problem, text, steps, prompted }) {
  const plan = prompted === "yes" ? [] : ["prompt"];
  if (problem !== "style") plan.push(text === "short" ? "context" : steps === "many" ? "agent" : "rag");
  if (problem !== "facts") plan.push("tune");
  return plan;
}

const CHOICES = [
  ["problem", "What goes wrong?", [["facts", "It does not know our facts"], ["style", "The style or format is wrong"], ["both", "Both"]]],
  ["prompted", "Have you tried a better prompt, with examples?", [["no", "Not yet"], ["yes", "Yes, it is not enough"]]],
  ["text", "How much text do you have?", [["long", "Many pages"], ["short", "A few pages"]]],
  ["steps", "Does one answer need several searches?", [["one", "Usually not"], ["many", "Often"]]],
];

function drawTry(place) {
  place.innerHTML = `
    <form class="controls">${CHOICES.map(([name, label, options]) => `<label class="wide">${label}
      <select name="${name}">${options.map(([value, words]) => `<option value="${value}">${words}</option>`).join("")}</select></label>`).join("")}</form>
    <div class="result" role="status"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const answers = Object.fromEntries(CHOICES.map(([name]) => [name, form[name].value]));
    // These two only matter when facts are missing, and the last only when there is a lot of text.
    form.text.disabled = answers.problem === "style";
    form.steps.disabled = form.text.disabled || answers.text === "short";
    place.querySelector(".result").innerHTML = `<ol>${suggest(answers).map((id, i) =>
      `<li>${i ? "Then, if your test questions still fail: " : "Start here: "}<strong>${ADVICE[id][0]}.</strong> ${ADVICE[id][1]}</li>`).join("")}</ol>`;
  }
  form.addEventListener("input", update);
  update();
}
