// Merging: what happens to the add-on afterwards?
import { bar } from "../charts.js";
import { term } from "../glossary.js";
import { tinyModel } from "../lib/lora-example.js";
import { add, distance, multiply, roundTo, trainAddOn } from "../lib/train.js";
import { player } from "../player.js";
import { biggest, showParts, weightRow } from "../weights.js";

export const BITS = [8, 4, 3, 2];
export const GOOD_ENOUGH = 0.1;

export const STEPS = [
  { row: "merge", parts: ["base", "change"], caption: `After LoRA training, we have two parts: the frozen model and the add-on. Every answer has to use both.` },
  { row: "merge", parts: ["base", "change", "merged"], caption: `<strong>Merging</strong> adds them together once. The answers stay the same, and the model is no bigger than before.` },
  { row: "round4", parts: ["merged", "small", "error"], caption: `To save memory, we can store each weight with fewer bits. With <strong>4 bits</strong> there are only 16 steps, so each weight is rounded a little.` },
  { row: "round2", parts: ["merged", "small", "error"], caption: `With <strong>2 bits</strong> there are only 4 steps. The model is even smaller, but now the errors are large.` },
];

export const lesson = {
  question: "What happens to the add-on afterwards?",
  intro: `You can keep it separate, or add it into the model for good.`,
  tryIt: `Use as few bits as you can, and stay under 10% error. Does the order matter?`,
  remember: `Merge first, then round once.`,
  more: `
    <h3>What are these called?</h3>
    <p>Storing weights with fewer bits is ${term("quantization", "quantization")}. Training a LoRA add-on on
    top of a 4-bit model is called QLoRA.</p>
    <h3>Should I always merge?</h3>
    <p>No. Merge when you have one add-on and want simple, fast answers. Keep add-ons separate when one
    model has several jobs: you load the big model once and switch between small add-ons.</p>
    <h3>Why does the order matter?</h3>
    <p>Each rounding adds error. If the model was rounded for training, add the finished add-on to the
    <em>original</em> model, and round the result once.</p>
    <h3>How much memory is that?</h3>
    <p>This is for a model with 1.5 billion weights, counting only the weights.</p>
    <div id="scores"></div>
    <h3>What is simplified here?</h3>
    <p>Merging and rounding are real here, on 144 weights. Real tools round more cleverly, so 4 bits usually
    cost less quality than this picture suggests. Test your own model before and after.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
  drawMore,
};

export function parts() {
  const { base, change: goal } = tinyModel();
  const { A, B } = trainAddOn(goal, 3);
  const change = multiply(B, A);
  return { base, change, merged: add(base, change) };
}

// order "merge-first": merge, then round once. "round-first": round the model, merge, round again.
export function shrink({ base, change, merged }, bits, order) {
  return order === "merge-first" ? roundTo(merged, bits) : roundTo(add(roundTo(base, bits), change), bits);
}

const steps = (bits) => `${bits} bits, ${2 ** bits} steps`;

async function drawFilm(place) {
  const model = parts();
  const most = biggest(model.merged);
  const rounding = (bits) => {
    const small = shrink(model, bits, "merge-first");
    return weightRow([
      { id: "merged", X: model.merged, name: "Merged model", note: "16 bits" },
      { id: "small", X: small, name: "Rounded", note: steps(bits), sign: "→" },
      { id: "error", X: add(small, model.merged, -1), name: "Rounding error", note: `${Math.round(distance(small, model.merged) * 100)}% off` },
    ], most);
  };
  const rows = {
    merge: weightRow([
      { id: "base", X: model.base, name: "Frozen model", note: "144 weights" },
      { id: "change", X: model.change, name: "Add-on", note: "B × A", sign: "+" },
      { id: "merged", X: model.merged, name: "Merged model", note: "144 weights", sign: "=" },
    ], most),
    round4: rounding(4),
    round2: rounding(2),
  };
  place.innerHTML = `<div class="steps"></div><div class="stage"></div>`;
  const stage = place.querySelector(".stage");
  let shown = null;
  player(place.querySelector(".steps"), STEPS, ({ row, parts: ids }) => {
    if (shown !== row) stage.innerHTML = rows[row];
    shown = row;
    showParts(stage, ids);
  });
}

async function drawTry(place) {
  const model = parts();
  const most = biggest(model.merged);
  place.innerHTML = `
    <form class="controls">
      <fieldset><legend>Bits per weight</legend>${BITS.map((bits, i) =>
        `<label><input type="radio" name="bits" value="${bits}"${i ? "" : " checked"}> ${bits}</label>`).join("")}</fieldset>
      <fieldset><legend>Order</legend>
        <label><input type="radio" name="order" value="round-first" checked> Round, merge, round again</label>
        <label><input type="radio" name="order" value="merge-first"> Merge, then round once</label></fieldset>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const bits = Number(form.bits.value);
    const small = shrink(model, bits, form.order.value);
    const off = distance(small, model.merged);
    const good = off < GOOD_ENOUGH;
    place.querySelector(".result").innerHTML = `<strong class="${good ? "found" : "missed"}">${good ? "✓" : "✗"}
      ${(off * 100).toFixed(1)}% error.</strong> The file is ${bits / 16 * 100}% of its 16-bit size.`;
    place.querySelector(".stage").innerHTML = weightRow([
      { id: "merged", X: model.merged, name: "Exact result", note: "16 bits" },
      { id: "small", X: small, name: "What you get", note: steps(bits), sign: "→" },
      { id: "error", X: add(small, model.merged, -1), name: "Error", note: "the difference" },
    ], most);
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const size = (bits) => (1.5 * bits) / 8;
  place.querySelector("#scores").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Bits per weight</th><th scope="col">Size</th></tr></thead>
    <tbody>${[16, 8, 4].map((bits) => `<tr><th scope="row">${bits}</th><td>${size(bits).toFixed(2)} GB${bar(bits / 16)}</td></tr>`).join("")}</tbody></table>`;
}
