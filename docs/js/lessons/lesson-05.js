// LoRA: how do you train a big model cheaply?
import { term } from "../glossary.js";
import { SIZE, tinyModel } from "../lib/lora-example.js";
import { add, distance, multiply, trainAddOn } from "../lib/train.js";
import { player } from "../player.js";
import { biggest, showParts, weightRow } from "../weights.js";

export const FILM_R = 3;
export const GOOD_ENOUGH = 0.05;

export const STEPS = [
  { parts: ["base"], caption: `This is a tiny model: a grid of 144 numbers, called <strong>weights</strong>. Fine-tuning changes the weights, so the model answers differently.` },
  { parts: ["base", "goal"], caption: `<strong>Full fine-tuning</strong> may change every weight. That is 144 numbers to train, and a full copy of the model to store.` },
  { parts: ["base", "B", "A"], caption: `<strong>LoRA</strong> freezes the model and trains two thin grids instead, B and A. Together they have only 72 numbers.` },
  { parts: ["base", "B", "A", "learned"], caption: `Multiply B by A, and you get a change for all 144 weights.` },
  { parts: ["base", "goal", "B", "A", "learned"], caption: `Compare it with the change we wanted. It is the same, with half the numbers. In a big model, the saving is far larger.` },
];

export const lesson = {
  question: "How do you train a big model cheaply?",
  intro: `Leave the model as it is, and train a small add-on.`,
  tryIt: `Find the smallest add-on that can copy the change we want.`,
  remember: `LoRA freezes the big model and trains a small add-on.`,
  more: `
    <h3>What are these called?</h3>
    <p>${term("lora", "LoRA")} is short for low-rank adaptation, and the add-on is called an adapter. The
    thin side of B and A is ${term("r", "r, the rank")}. The strength is ${term("alpha", "alpha")} divided by
    r. LoRA belongs to a family called PEFT, parameter-efficient fine-tuning.</p>
    <h3>How much does it save in a real model?</h3>
    <p>One grid in a small LLM can have 1,536 rows and 1,536 columns: about 2.4 million weights. With r = 16,
    LoRA trains 49,152 numbers for that grid, which is about 2%.</p>
    <h3>Which r do I need?</h3>
    <p>Our change is made of 3 simple patterns, so r = 3 copies it and a higher r adds nothing. With a real task
    you cannot know this first. Start with a common value and compare it on new questions.</p>
    <h3>What does alpha do?</h3>
    <p>It sets how strongly the add-on counts. Here you change the strength after training, to see the
    effect. In practice you choose alpha before training and leave it.</p>
    <h3>What is simplified here?</h3>
    <p>The training is real, but we show the add-on the exact change to copy. A real add-on only sees
    examples, and has to find a useful change by itself. Real models also have many grids.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
};

export function learn(r) {
  const { base, change } = tinyModel();
  const { A, B } = trainAddOn(change, r);
  return { base, change, A, B, learned: multiply(B, A), trained: 2 * SIZE * r };
}

async function drawFilm(place) {
  const { base, change, A, B, learned } = learn(FILM_R);
  const most = biggest(base);
  const all = SIZE * SIZE;
  place.innerHTML = `<div class="steps"></div><div class="stage">
    ${weightRow([
      { id: "base", X: base, name: "Model", note: `${all} weights` },
      { id: "goal", X: change, name: "Change we want", note: `${all} numbers` },
    ], most)}
    ${weightRow([
      { id: "B", X: B, name: "B", note: `${SIZE * FILM_R} numbers` },
      { id: "A", X: A, name: "A", note: `${SIZE * FILM_R} numbers`, sign: "×" },
      { id: "learned", X: learned, name: "Change from LoRA", note: "B × A", sign: "=" },
    ], most)}</div>`;
  player(place.querySelector(".steps"), STEPS, ({ parts }) => showParts(place, parts));
}

async function drawTry(place) {
  place.innerHTML = `
    <form class="controls">
      <label>r, the size of the add-on: <output name="rText"></output>
        <input type="range" name="r" min="1" max="6" value="1"></label>
      <label>Strength (alpha / r): <output name="strengthText"></output>
        <input type="range" name="strength" min="0" max="2" step="0.25" value="1"></label>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const r = Number(form.r.value);
    const strength = Number(form.strength.value);
    const { base, change, A, B, learned, trained } = learn(r);
    const used = add(learned, learned, strength - 1);
    const off = distance(used, change);
    const good = off <= GOOD_ENOUGH;
    form.rText.value = r;
    form.strengthText.value = strength;
    place.querySelector(".result").innerHTML = `<strong class="${good ? "found" : "missed"}">${good
      ? "✓ It copies the change." : `✗ It is ${Math.round(off * 100)}% off.`}</strong>
      The add-on trains ${trained} numbers. Full fine-tuning trains ${SIZE * SIZE}.`;
    const most = biggest(base);
    place.querySelector(".stage").innerHTML = weightRow([
      { id: "B", X: B, name: "B", note: `${SIZE} × ${r}` },
      { id: "A", X: A, name: "A", note: `${r} × ${SIZE}`, sign: "×" },
      { id: "learned", X: used, name: "Change from LoRA", note: "with this strength", sign: "=" },
      { id: "goal", X: change, name: "Change we want", note: "the goal" },
    ], most);
  }
  form.addEventListener("input", update);
  update();
}
