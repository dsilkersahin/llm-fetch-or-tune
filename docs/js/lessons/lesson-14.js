// The whole process: how does fine-tuning work from end to end?
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { filmSteps, showFilm } from "../film-kit.js";
import { term } from "../glossary.js";
import { METHODS, showGb, trainingMemory } from "../lib/memory.js";
import { TUNING_FILM, tuningStory } from "../tuning-film.js";

export const CARDS = [8, 12, 16, 24, 48, 80];
export const STEPS = filmSteps(TUNING_FILM);

export const lesson = {
  question: "How does fine-tuning work from end to end?",
  intro: `From a few examples to a model you can use, with SFT, LoRA and QLoRA.`,
  tryIt: `Pick your graphics card. What is the biggest model you can train, and with which method?`,
  remember: `Good examples matter most. LoRA and QLoRA make the training affordable.`,
  more: `
    <h3>What are SFT, LoRA and QLoRA?</h3>
    <p>${term("sft", "SFT")} is <em>what</em> you do: train on prompts with good answers. ${term("lora", "LoRA")} and
    ${term("qlora", "QLoRA")} are <em>how</em> you do it with less memory. So you can do SFT with LoRA.</p>
    <h3>What do the leading open models do?</h3>
    <p>They continue after SFT. <a href="https://arxiv.org/abs/2411.15124">Tulu 3</a> published its recipe: SFT, then
    ${term("dpo", "DPO")}, then reinforcement learning with rewards that can be checked, such as a correct
    result in maths. For your own project, SFT is usually the first step.</p>
    <h3>Is LoRA as good as full fine-tuning?</h3>
    <p>Often, if it is set up well and the dataset is not too large
    (<a href="https://thinkingmachines.ai/blog/lora/">LoRA Without Regret</a>). But an
    <a href="https://arxiv.org/abs/2405.09673">earlier study</a> found that it learned less and also forgot less.</p>
    <h3>Which models are in the list?</h3>
    <div id="models"></div>
    <h3>How is the memory estimated?</h3>
    <p>Per weight: 12 bytes for full fine-tuning, 2 for LoRA and half a byte for QLoRA, plus the add-on and 20% for the
    text. Our own LoRA run used 3.8 GB, and this rule says 4.0. Long texts and big batches need more. The
    <a href="https://arxiv.org/abs/2305.14314">QLoRA paper</a> trained a 65B model on one 48 GB card.</p>
    <h3>Can I use the film?</h3>
    <p>Yes, as a <a href="media/fine-tuning-end-to-end.gif">GIF</a>.</p>`,
  drawFilm,
  drawTry,
  drawMore,
};

async function drawFilm(place) {
  const [{ questions }, { models }, run] = await Promise.all(["questions", "models", "training-run"].map(loadData));
  showFilm(place, TUNING_FILM, tuningStory({ questions, models, run }));
}

async function drawTry(place) {
  const { models } = await loadData("models");
  place.innerHTML = `
    <form class="controls">
      <label>Model <select name="model">${models.map((m, i) => `<option value="${i}"${m.name === "Qwen3.8-27B" ? " selected" : ""}>${m.name} (${m.billion} billion weights)</option>`).join("")}</select></label>
      <label>Graphics card <select name="card">${CARDS.map((gb) => `<option${gb === 24 ? " selected" : ""} value="${gb}">${gb} GB</option>`).join("")}</select></label>
    </form>
    <p class="result" role="status"></p>
    <table class="score plain"><thead><tr><th scope="col">Method</th><th scope="col">Memory needed</th><th scope="col">Fits?</th></tr></thead><tbody></tbody></table>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const model = models[form.model.value];
    const card = Number(form.card.value);
    const needs = METHODS.map((m) => ({ ...m, gb: trainingMemory(model.billion, m.id) }));
    const best = needs.find(({ gb }) => gb <= card);
    place.querySelector(".result").innerHTML = `<strong class="${best ? "found" : "missed"}">${best ? `✓ ${best.name} fits.` : "✗ Nothing fits on this card."}</strong>
      ${best ? "" : "Choose a smaller model, or rent a bigger machine."} These are rough estimates.`;
    place.querySelector("tbody").innerHTML = needs.map(({ name, gb }) => `<tr><th scope="row">${name}</th>
      <td>${showGb(gb)}${bar(Math.min(gb / card, 1))}</td><td class="${gb <= card ? "found" : "missed"}">${gb <= card ? "✓ Yes" : "✗ No"}</td></tr>`).join("");
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const { models, checked, notice } = await loadData("models");
  place.querySelector("#models").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Model</th><th scope="col">Weights</th><th scope="col">Licence</th></tr></thead>
    <tbody>${models.map((m) => `<tr><th scope="row"><a href="${m.url}">${m.name}</a>${m.ours ? "<small>Used in our own test</small>" : ""}</th>
      <td>${m.billion} billion</td><td>${m.licence}</td></tr>`).join("")}</tbody></table>
    <p>Checked on ${checked}. ${notice} These are examples, not a ranking.</p>`;
}
