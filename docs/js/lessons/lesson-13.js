// The whole pipeline: how does RAG work from end to end?
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { runPipeline } from "../lib/pipeline.js";
import { SCENES, filmPlayer, filmStory } from "../pipeline-film.js";
import { player } from "../player.js";

export const STEPS = SCENES.map(({ name, caption, seconds }, scene) => ({ scene, seconds: seconds + 1.5, caption: `<strong>${name}.</strong> ${caption}` }));

// The questions to try. The guesses are ours: what a model might say from everyday text.
export const EXAMPLES = [
  { id: "q14", guesses: [{ word: "a towel", count: 3 }, { word: "a blanket", count: 2 }, { word: "its collar", count: 1 }] },
  { id: "q21", guesses: [{ word: "the vet", count: 3 }, { word: "a nurse", count: 2 }, { word: "Anna", count: 1 }] },
  { id: "q06", guesses: [{ word: "waiting room", count: 3 }, { word: "exam room", count: 2 }, { word: "front desk", count: 1 }] },
  { id: "q46", guesses: [{ word: "front door", count: 3 }, { word: "main door", count: 2 }, { word: "back door", count: 1 }] },
];
export const START = { size: 40, overlapShare: 0, atHeadings: true, method: "meaning", k: 3, order: "best-first", budget: 100, temperature: 0 };

export const lesson = {
  question: "How does RAG work from end to end?",
  intro: `Every setting you have met so far, working together in one pipeline.`,
  tryIt: `Change one setting and see which stage loses the fact. Can you break all four?`,
  remember: `An answer is only as good as the weakest stage before it.`,
  more: `
    <h3>What are the stages called?</h3>
    <p>Preparing the documents is <strong>indexing</strong>: ${term("chunk", "chunking")},
    ${term("embedding", "embedding")} and storing in a ${term("vector-database", "vector database")}. It is
    done once, and again when a document changes. Every question then goes through
    <strong>retrieval</strong>, <strong>augmentation</strong> (building the
    ${term("prompt", "prompt")}) and <strong>generation</strong>. Together they spell
    ${term("rag", "RAG")}.</p>
    <h3>Where do I look when an answer is wrong?</h3>
    <p>Go through the stages in order. Is the fact whole in one chunk? Is that chunk in the ${term("k", "top k")}?
    Did it fit in the ${term("context-window", "context window")}? Only then look at the LLM.</p>
    <h3>What is simplified here?</h3>
    <p>The chunks, searches and prompts are real. The embeddings are our small hand-made ones. The answers
    in stage 4 come from a word picker, not an LLM: with the fact in the prompt it prefers the right
    answer, and without it, it guesses. A real LLM may say "I don't know". Real systems often add a
    reranker, a second model that sorts the results again.</p>
    <h3>Can I use the film?</h3>
    <p>Yes. It is also a <a href="media/rag-end-to-end.gif">GIF of the whole pipeline</a> (about 1 MB,
    42 seconds).</p>`,
  drawFilm,
  drawTry,
};

async function load() {
  const [{ pages }, { questions }, dictionary] = await Promise.all(
    ["handbook", "questions", "word-vectors"].map(loadData));
  return { pages, questions, dictionary };
}

async function drawFilm(place) {
  const story = filmStory(await load());
  place.innerHTML = `<div class="steps"></div><div class="stage film"></div>`;
  const show = filmPlayer(place.querySelector(".stage"), story);
  player(place.querySelector(".steps"), STEPS, ({ scene }) => show(scene));
}

// A vector as cells. The numbers are also given as text, for screen readers.
function cells(vector, concepts) {
  const most = Math.max(...vector);
  const named = vector.map((value, i) => ({ value, name: concepts[i] })).filter(({ value }) => value)
    .sort((a, b) => b.value - a.value).slice(0, 3).map(({ value, name }) => `${name} ${value.toFixed(2)}`);
  return `<span class="cells" aria-hidden="true">${vector.map((value) =>
    `<i style="opacity:${value ? 0.3 + (0.7 * value) / most : 0.12}"></i>`).join("")}</span><small>Biggest numbers: ${named.join(", ")}</small>`;
}

const STAGES = ["chunk", "retrieve", "augment", "generate"];
// The stage that loses the fact, for each thing that can happen to it.
const LOST_AT = { "split": 0, "not-found": 1, "cut": 2, "present": 4 };

async function drawTry(place) {
  const data = await load();
  const range = (name, label, min, max, step) => `<label>${label}: <output name="${name}Text"></output>
    <input type="range" name="${name}" min="${min}" max="${max}" step="${step}"></label>`;
  const stage = (id, title, plain, controls) => `<li id="stage-${id}"><h3>${title} <span class="state"></span></h3><p>${plain}</p>
    <div class="controls">${controls}</div><div class="output"></div></li>`;

  place.innerHTML = `
    <form>
      <div class="controls"><label class="wide">Question
        <select name="question">${EXAMPLES.map(({ id }, i) =>
          `<option value="${i}">${data.questions.find((q) => q.id === id).question}</option>`).join("")}</select></label></div>
      <p class="result" role="status"></p>
      <ol class="pipeline">
        ${stage("chunk", "Chunk and embed", "Cut the pages, then turn each chunk into an embedding.",
          `${range("size", "Chunk size", 10, 60, 5)}${range("overlap", "Chunk overlap", 0, 50, 10)}
          <label class="tick wide"><input type="checkbox" name="atHeadings"> Also cut at every heading</label>`)}
        ${stage("retrieve", "Retrieve", "Embed the question and find the best chunks.",
          `<label>Search type <select name="method"><option value="keyword">Keywords (BM25)</option>
            <option value="meaning">Embeddings (cosine similarity)</option><option value="hybrid">Hybrid (both)</option></select></label>
          ${range("k", "Top k", 1, 10, 1)}`)}
        ${stage("augment", "Augment", "Put the chunks into the prompt, next to the question.",
          `${range("budget", "Context limit", 40, 300, 20)}
          <label>Order of chunks <select name="order"><option value="best-first">Best first</option><option value="best-last">Best last</option></select></label>`)}
        ${stage("generate", "Generate", "The LLM reads the prompt and writes the answer.", range("temperature", "Temperature", 0, 2, 0.1))}
      </ol>
      <button type="button" class="quiet reset">Reset all settings</button>
    </form>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());
  const output = (id) => place.querySelector(`#stage-${id} .output`);
  const say = (name, text) => {
    form[`${name}Text`].value = text;
    form[name].setAttribute("aria-valuetext", text);
  };

  function reset() {
    for (const name of ["size", "k", "budget", "temperature", "method", "order"]) form[name].value = START[name];
    form.overlap.value = START.overlapShare * 100;
    form.atHeadings.checked = START.atHeadings;
    update();
  }

  function update() {
    const { id, guesses } = EXAMPLES[form.question.value];
    const question = data.questions.find((q) => q.id === id);
    const settings = {
      size: Number(form.size.value), overlapShare: Number(form.overlap.value) / 100, atHeadings: form.atHeadings.checked,
      method: form.method.value, k: Number(form.k.value), order: form.order.value,
      budget: Number(form.budget.value), temperature: Number(form.temperature.value),
    };
    const run = runPipeline({ ...data, question, guesses }, settings);
    const [{ sentence }] = question.evidence;
    say("size", `${settings.size} words`);
    say("overlap", `${form.overlap.value}%`);
    say("k", form.k.value);
    say("budget", `${settings.budget} words`);
    say("temperature", settings.temperature.toFixed(1));

    // Mark each stage: passed, lost here, or too late.
    const lost = run.state === "present" && run.right < run.tries.length ? 3 : LOST_AT[run.state];
    STAGES.forEach((name, i) => {
      const item = place.querySelector(`#stage-${name}`);
      item.className = i < lost ? "ok" : i === lost ? "lost" : "after";
      item.querySelector(".state").textContent = i < lost ? "✓" : i === lost ? (i === 3 ? "✗ Sometimes wrong" : "✗ Fact lost here") : "";
    });
    place.querySelector(".result").innerHTML = `<strong class="${lost === 4 ? "found" : "missed"}">${lost === 4 ? "✓" : "✗"}
      Right in ${run.right} of ${run.tries.length} tries.</strong> ${lost === 4 ? "The fact got through every stage."
        : lost === 3 ? "The fact is in the prompt, but a high temperature still picks other words."
        : `The fact is lost at stage ${lost + 1}. Later stages cannot bring it back.`}`;

    output("chunk").innerHTML = `<p>${run.chunks.length} chunks. ${run.stored
      ? `One holds the whole fact: <mark>${sentence}</mark>` : `<span class="broken">${sentence}</span> is cut: no chunk holds all of it.`}</p>
      ${run.stored ? `<p>Its embedding: ${cells(run.stored, data.dictionary.concepts)}</p>` : ""}`;

    output("retrieve").innerHTML = `<p>Embedding of the question: ${cells(run.asked, data.dictionary.concepts)}</p>
      ${run.stored ? `<p>Cosine similarity to the right chunk: ${run.similarity.toFixed(2)}.
        ${run.position ? `With this search it is number ${run.position}.` : "This search does not find it at all."}</p>` : ""}
      <ol class="hits">${run.hits.map((hit) => `<li${hit.text.includes(sentence) ? ` class="needed"` : ""}>${hit.title}</li>`).join("")}</ol>`;

    const highlight = (text) => text.replace(sentence, `<mark>${sentence}</mark>`);
    output("augment").innerHTML = `<details><summary>${{
      "present": "The prompt contains the fact.", "cut": "The prompt was full, and the fact was cut off.",
    }[run.state] ?? "The prompt does not contain the fact."} Read it</summary>
      <div class="prompt">${run.context.map(({ kept, cut }) => `<p class="part">${highlight(kept)}${cut
        ? ` <del><span class="hidden">Cut off: </span>${highlight(cut)}</del>` : ""}</p>`).join("")}
      <p><strong>Question:</strong> ${question.question}</p></div></details>`;

    output("generate").innerHTML = `<p>Ten tries: ${run.right} right ${bar(run.right / run.tries.length)}</p>
      <p class="runs">${run.tries.map((word) => word === question.answer ? `<mark>${word}</mark>` : `<span>${word}</span>`).join(" ")}</p>`;
  }

  // Keep the prompt open while the settings change.
  form.addEventListener("input", () => {
    const open = output("augment").querySelector("details").open;
    update();
    output("augment").querySelector("details").open = open;
  });
  place.querySelector(".reset").addEventListener("click", reset);
  reset();
}
