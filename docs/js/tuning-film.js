// Fine-tuning from end to end as a film: SFT, LoRA, QLoRA, and what today's open models add.
import { C, arrow, box, ease, group, mix, panel, text } from "./film-kit.js";
import { tinyModel } from "./lib/lora-example.js";
import { METHODS, showGb, trainingMemory } from "./lib/memory.js";
import { add, multiply, roundTo, trainAddOn } from "./lib/train.js";
import { biggest } from "./weights.js";

const EXAMPLES = ["q02", "q12", "q23"];
export const BIG = "Qwen3.8-27B";

export function tuningStory({ questions, models, run }) {
  const { base, change } = tinyModel();
  const { A, B } = trainAddOn(change, 3);
  return {
    run, models,
    ours: models.find((m) => m.ours),
    big: models.find((m) => m.name === BIG),
    examples: EXAMPLES.map((id) => questions.find((q) => q.id === id)),
    base, A, B, learned: multiply(B, A), rounded: roundTo(base, 4),
  };
}

function cells(X, x, y, cell, { dim = 1, glow = 0 } = {}) {
  const most = biggest(X);
  return X.map((row, i) => row.map((value, j) => `<rect x="${x + j * cell}" y="${y + i * cell}" width="${cell - 2}" height="${cell - 2}" rx="2" fill="${value < 0 ? C.orange : C.blue}" opacity="${(dim * (0.12 + 0.88 * Math.min(Math.abs(value) / most, 1))).toFixed(2)}"/>`).join("")).join("")
    + (glow ? `<rect x="${x - 7}" y="${y - 7}" width="${X[0].length * cell + 12}" height="${X.length * cell + 12}" rx="10" fill="none" stroke="${C.moon}" stroke-width="3" opacity="${glow}"/>` : "");
}

const memory = (story, method, s, start) => group(ease(s, start), text(360, 524, `Memory to train our 1.5B model: about ${showGb(trainingMemory(story.ours.billion, method))}`, { size: 22, weight: 700, anchor: "middle", fill: C.moon }));

const scenes = [
  {
    name: "Examples", lane: "DATA", seconds: 5, chips: ["prompt + answer", "JSONL"],
    caption: "Supervised fine-tuning (SFT) starts with examples: a prompt, and the answer we want.",
    draw: (s, { examples }) => examples.map((q, i) => {
      const come = ease(s, 0.2 + i * 0.6);
      return group(come, box(50, 116 + i * 138, 620, 120) + text(72, 148 + i * 138, "PROMPT", { size: 17, weight: 700, fill: C.accent })
        + text(72, 176 + i * 138, q.question, { size: 21 }) + text(72, 218 + i * 138, "ANSWER", { size: 17, weight: 700, fill: C.moon })
        + text(170, 219 + i * 138, q.answer, { size: 22, weight: 700, fill: C.moon }), mix(60, 0, come));
    }).join(""),
  },
  {
    name: "SFT: practise", lane: "TRAIN", seconds: 7, chips: ["loss", "backpropagation"],
    caption: "The model guesses the answer. We measure how wrong it is, the loss, and adjust its weights a little.",
    draw(s, { examples }) {
      const [{ answer }] = examples;
      const turn = Math.min(Math.floor(s / 2.2), 2);
      const local = s - turn * 2.2;
      const guess = ["Form A-12", "B-12", answer][turn];
      const right = turn === 2;
      return panel(112, 74, "PROMPT", [examples[0].question], { size: 21 }) + arrow(360, 190, 360, 214)
        + box(250, 220, 220, 78, { stroke: C.accent, fill: local < 0.5 ? C.glow : C.card }) + text(360, 269, "LLM", { size: 32, weight: 700, anchor: "middle" })
        + arrow(300, 304, 200, 340) + arrow(420, 304, 520, 340)
        + box(70, 346, 270, 92, { stroke: right ? C.good : C.bad }) + text(90, 376, "GUESS", { size: 17, weight: 700, fill: C.soft })
        + text(90, 414, guess, { size: 27, weight: 700, fill: right ? C.good : C.bad, opacity: ease(local, 0.4, 0.3) })
        + box(380, 346, 270, 92, { stroke: C.moon }) + text(400, 376, "WANTED", { size: 17, weight: 700, fill: C.soft }) + text(400, 414, answer, { size: 27, weight: 700, fill: C.moon })
        + text(360, 484, right ? "Loss: low" : `Loss: ${["high", "lower"][turn]} → adjust the weights`, { size: 24, weight: 700, anchor: "middle", opacity: ease(local, 0.9, 0.3) })
        + (right ? "" : `<path d="M660 484 h28 V258 H480" fill="none" stroke="${C.moon}" stroke-width="3" stroke-dasharray="7 6" marker-end="url(#tip)" opacity="${ease(local, 1.2, 0.3)}"/>`);
    },
  },
  {
    name: "The loss falls", lane: "TRAIN", seconds: 5, chips: ["lr = 2e-4", "10 epochs"],
    caption: "This is our own run on a laptop. The loss falls as the model learns its examples.",
    draw(s, { run }) {
      const x = (i) => 120 + (i / (run.losses.length - 1)) * 520;
      const y = (loss) => 460 - (loss / 1.6) * 310;
      const shown = 1 + ease(s, 0.3, 3) * (run.losses.length - 1);
      const points = run.losses.slice(0, Math.floor(shown));
      return [0, 0.5, 1, 1.5].map((v) => `<line x1="110" x2="650" y1="${y(v)}" y2="${y(v)}" stroke="${C.line}"/>` + text(96, y(v) + 7, v, { size: 20, anchor: "end", fill: C.soft })).join("")
        + `<path d="${points.map((loss, i) => `${i ? "L" : "M"}${x(i)} ${y(loss)}`).join("")}" fill="none" stroke="${C.blue}" stroke-width="4" stroke-linejoin="round"/>`
        + points.map((loss, i) => `<circle cx="${x(i)}" cy="${y(loss)}" r="7" fill="${C.blue}" stroke="${C.sky}" stroke-width="2"/>`).join("")
        + text(x(0) + 16, y(run.losses[0]) + 8, run.losses[0].toFixed(2), { size: 22, weight: 700 })
        + text(x(run.losses.length - 1), y(run.losses.at(-1)) - 20, run.losses.at(-1).toFixed(2), { size: 22, weight: 700, anchor: "middle", opacity: ease(s, 3.2, 0.3) })
        + text(120, 496, "1", { size: 20, anchor: "middle", fill: C.soft }) + text(640, 496, "10", { size: 20, anchor: "middle", fill: C.soft })
        + text(380, 496, "Epoch", { size: 20, anchor: "middle", fill: C.soft }) + text(110, 132, "Training loss", { size: 22, weight: 700 });
    },
  },
  {
    name: "Full fine-tuning", lane: "METHOD", seconds: 5, chips: ["all weights", "16-bit"],
    caption: "Full fine-tuning may change every weight. It is powerful, but it needs a lot of memory.",
    draw: (s, story) => cells(story.base, 216, 130, 24, { glow: 0.4 + 0.6 * Math.abs(Math.sin(s * 2)) })
      + text(360, 462, "Every weight can change", { size: 24, weight: 700, anchor: "middle" }) + memory(story, "full", s, 1.4),
  },
  {
    name: "LoRA", lane: "METHOD", seconds: 6, chips: ["r = 16", "alpha = 32"],
    caption: "LoRA freezes the model and trains a small add-on, B times A. Ours has about 1% as many numbers.",
    draw: (s, story) => cells(story.base, 70, 140, 20, { dim: mix(1, 0.45, ease(s, 0.3)) }) + text(190, 414, "Frozen model", { size: 22, weight: 700, anchor: "middle", fill: C.soft })
      + text(346, 270, "+", { size: 44, weight: 700, anchor: "middle", fill: C.soft })
      + group(ease(s, 1), cells(story.B, 390, 140, 20, { glow: 1 }) + text(420, 414, "B", { size: 24, weight: 700, anchor: "middle" }))
      + group(ease(s, 1.5), text(468, 270, "×", { size: 34, anchor: "middle", fill: C.soft }) + cells(story.A, 494, 230, 15, { glow: 1 }) + text(584, 316, "A", { size: 24, weight: 700, anchor: "middle" }))
      + group(ease(s, 2.4), text(360, 470, `Trained: ${(story.run.trained_numbers / 1e6).toFixed(0)} million numbers. Frozen: ${(story.ours.billion * 1000).toLocaleString("en")} million.`, { size: 21, anchor: "middle" }))
      + memory(story, "lora", s, 3),
  },
  {
    name: "QLoRA", lane: "METHOD", seconds: 6, chips: ["4-bit NF4", "r = 16"],
    caption: "QLoRA also stores the frozen model in 4 bits. Only the frozen part is rounded, not the add-on.",
    draw(s, story) {
      const small = ease(s, 0.8, 1);
      return `<g transform="translate(${70 + 60 * small} ${140 + 60 * small}) scale(${mix(1, 0.5, small)})">${cells(small > 0.5 ? story.rounded : story.base, 0, 0, 20, { dim: 0.6 })}</g>`
        + text(190, 414, small > 0.5 ? "Frozen, 4 bits" : "Frozen, 16 bits", { size: 22, weight: 700, anchor: "middle", fill: C.soft })
        + text(346, 270, "+", { size: 44, weight: 700, anchor: "middle", fill: C.soft })
        + cells(story.B, 390, 140, 20, { glow: 1 }) + text(420, 414, "B", { size: 24, weight: 700, anchor: "middle" })
        + text(468, 270, "×", { size: 34, anchor: "middle", fill: C.soft }) + cells(story.A, 494, 230, 15, { glow: 1 }) + text(584, 316, "A", { size: 24, weight: 700, anchor: "middle" })
        + group(ease(s, 2), text(360, 470, "The frozen part is 4 times smaller", { size: 21, anchor: "middle" })) + memory(story, "qlora", s, 2.6);
    },
  },
  {
    name: "Does it fit?", lane: "METHOD", seconds: 5.5, chips: [BIG, "rough estimates"],
    caption: "The same method choice on a bigger model. Only QLoRA fits on one 24 GB graphics card.",
    draw(s, { big }) {
      const needs = METHODS.map((m) => ({ ...m, gb: trainingMemory(big.billion, m.id) }));
      const most = needs[0].gb;
      const limit = 70 + 500 * (24 / most);
      return needs.map(({ name, gb }, i) => {
        const y = 138 + i * 122;
        const w = Math.max(500 * (gb / most) * ease(s, 0.3 + i * 0.7, 0.8), 1);
        const fits = gb <= 24;
        return text(70, y, name, { size: 23, weight: 700 }) + `<rect x="70" y="${y + 16}" width="${w}" height="24" rx="4" fill="${C.blue}"/>`
          + text(82 + w, y + 36, `${showGb(gb)}${fits ? " ✓" : ""}`, { size: 22, weight: 700, fill: fits ? C.good : C.ink, opacity: ease(s, 0.9 + i * 0.7, 0.3) });
      }).join("") + group(ease(s, 2.8), [146, 268, 390].map((y) => `<line x1="${limit}" x2="${limit}" y1="${y}" y2="${y + 40}" stroke="${C.moon}" stroke-width="3"/>`).join("") + `<line x1="${limit}" x2="${limit}" y1="444" y2="496" stroke="${C.moon}" stroke-width="3" stroke-dasharray="6 5"/>` + text(limit + 10, 494, "One 24 GB graphics card", { size: 20, fill: C.moon }));
    },
  },
  {
    name: "Beyond SFT", lane: "TODAY", seconds: 6, chips: ["SFT", "DPO", "RL"],
    caption: "Leading open models add more steps after SFT. Tulu 3 is one that published its full recipe.",
    draw: (s) => [["Pretraining", "Read a huge amount of text"], ["SFT", "Copy good answers"], ["DPO", "Prefer the better of two answers"], ["RL", "Practise, with answers we can check"]].map(([name, plain], i) => {
      const y = 108 + i * 108;
      const on = ease(s, 0.3 + i * 0.9);
      return box(70, y, 580, 80, { stroke: i === 1 ? C.moon : C.accent, opacity: mix(0.2, 1, on) }) + text(94, y + 50, name, { size: 26, weight: 700, fill: i === 1 ? C.moon : C.ink, opacity: on })
        + text(284, y + 49, plain, { size: 18, fill: C.soft, opacity: on }) + (i ? arrow(360, y - 25, 360, y - 5, on) : "");
    }).join(""),
  },
  {
    name: "Open models to start from", lane: "TODAY", seconds: 6, chips: ["checked 29 Dec 2026", "QLoRA = memory to train"],
    caption: "Their licences let you fine-tune them. Check the size too: the biggest needs many graphics cards.",
    draw: (s, { models }) => text(82, 122, "Model", { size: 19, weight: 700, fill: C.soft }) + text(382, 122, "Weights", { size: 19, weight: 700, fill: C.soft, anchor: "end" }) + text(420, 122, "Licence", { size: 19, weight: 700, fill: C.soft }) + text(638, 122, "QLoRA", { size: 19, weight: 700, fill: C.soft, anchor: "end" })
      + models.map((m, i) => {
        const y = 136 + i * 66;
        return group(ease(s, 0.2 + i * 0.4), box(66, y, 588, 56, { r: 10, stroke: m.ours ? C.moon : C.line }) + text(82, y + 36, m.name, { size: 20, weight: 700, fill: m.ours ? C.moon : C.ink })
          + text(382, y + 36, `${m.billion < 10 ? m.billion.toFixed(1) : Math.round(m.billion)}B`, { size: 20, anchor: "end" }) + text(420, y + 36, m.licence, { size: 19, fill: C.soft })
          + text(638, y + 36, showGb(trainingMemory(m.billion, "qlora")), { size: 20, anchor: "end" }));
      }).join(""),
  },
  {
    name: "Fine-tuning, end to end", lane: "", seconds: 6, chips: [],
    caption: "Collect examples, train, test on new questions, then merge and use the model.",
    draw(s) {
      const items = [["Examples", ""], ["SFT", "LoRA / QLoRA"], ["Evaluate", "new questions"], ["Use it", ""], ["Quantize", "fewer bits"], ["Merge", "add-on + model"]];
      return items.map(([name, plain], n) => {
        // The second row runs from right to left.
        const column = n < 3 ? n : n - 3;
        const order = n < 3 ? n : 8 - n;
        const [x, y] = [22 + column * 236, n < 3 ? 150 : 350];
        const on = ease(s, 0.2 + order * 0.6);
        const end = n === 3;
        const joins = n < 2 ? arrow(x + 206, y + 52, x + 228, y + 52, on) : n === 2 ? arrow(x + 102, y + 110, x + 102, y + 192, on) : n > 3 ? arrow(x - 8, y + 52, x - 26, y + 52, on) : "";
        return box(x, y, 204, 104, { stroke: end ? C.moon : C.accent, fill: end ? C.moon : C.card, opacity: mix(0.2, 1, on) })
          + text(x + 102, y + (plain ? 48 : 62), name, { size: 26, weight: 700, anchor: "middle", fill: end ? C.sky : C.ink, opacity: on })
          + text(x + 102, y + 78, plain, { size: 18, anchor: "middle", fill: C.soft, opacity: on }) + joins;
      }).join("") + `<path d="M596 144 V118 H124 V142" fill="none" stroke="${C.bad}" stroke-width="3" stroke-dasharray="7 6" marker-end="url(#tip)" opacity="${ease(s, 2.2)}"/>`
        + text(360, 108, "Not good enough? Improve the examples", { size: 18, anchor: "middle", fill: C.bad, opacity: ease(s, 2.4) });
    },
  },
];

export const TUNING_FILM = { scenes, lanes: { DATA: "PREPARE", TRAIN: "TRAIN", METHOD: "CHOOSE A METHOD", TODAY: "OPEN MODELS TODAY" } };
