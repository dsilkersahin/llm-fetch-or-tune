// The films of the two Choosing pages. The numbers come from docs/data/results.json.
import { C, arrow, box, ease, group, mix, panel, text } from "./film-kit.js";

export const FILM_QUESTION = "q21";

export function factStory({ handbook, results }) {
  const question = results.questions.find((q) => q.id === FILM_QUESTION);
  const change = handbook.pages.flatMap((p) => p.changes).find(({ old }) => old.includes(question.answers[1]) && old.includes("Compass"));
  return { question, change, systems: results.systems };
}

const reply = (story, system) => story.question.replies[system][2][0].text;
const answerBox = (words, good, opacity) => group(opacity, box(80, 420, 560, 86, { stroke: good ? C.good : C.bad })
  + text(360, 473, `${good ? "✓" : "✗"} ${words}`, { size: 25, weight: 700, anchor: "middle", fill: good ? C.good : C.bad }));

const factScenes = [
  {
    name: "One fact changes", lane: "CHANGE", seconds: 5, chips: ["handbook v1 → v2"],
    caption: "The clinic changes 10 facts in its handbook. One of them: Hana now leads the Compass visits.",
    draw: (s, { change }) => panel(130, 120, "HANDBOOK, VERSION 1", [change.old], { size: 24, opacity: mix(1, 0.45, ease(s, 1.4)) })
      + arrow(360, 262, 360, 306, ease(s, 1.2))
      + group(ease(s, 1.7), panel(316, 120, "HANDBOOK, VERSION 2", [change.new], { size: 24, stroke: C.moon, fill: C.moon }), 0, mix(30, 0, ease(s, 1.7))),
  },
  {
    name: "RAG looks it up", lane: "ASK", seconds: 5.5, chips: ["re-index", "top k = 3"],
    caption: "RAG searches the new handbook, so the LLM reads the new fact. The model itself did not change.",
    draw: (s, story) => panel(108, 78, "QUESTION", [story.question.question], { size: 23 }) + arrow(360, 190, 360, 226, ease(s, 0.6))
      + group(ease(s, 0.9), panel(234, 84, "FOUND IN THE NEW HANDBOOK", [story.change.new], { size: 23, stroke: C.moon, fill: C.moon }))
      + arrow(360, 324, 360, 408, ease(s, 1.9)) + answerBox(reply(story, "rag"), true, ease(s, 2.4)),
  },
  {
    name: "Fine-tuning remembers", lane: "ASK", seconds: 5.5, chips: ["stale knowledge", "retrain"],
    caption: "The fine-tuned model learned the old handbook. Nobody trained it again, so it gives the old answer.",
    draw: (s, story) => panel(108, 78, "QUESTION", [story.question.question], { size: 23 }) + arrow(360, 190, 360, 226, ease(s, 0.6))
      + group(ease(s, 0.9), box(160, 234, 400, 84, { stroke: C.accent, fill: C.glow }) + text(360, 270, "Fine-tuned LLM", { size: 26, weight: 700, anchor: "middle" })
        + text(360, 300, "Learned from version 1", { size: 20, anchor: "middle", fill: C.soft }))
      + arrow(360, 324, 360, 408, ease(s, 1.9)) + answerBox(`${reply(story, "tuned")} (the old answer)`, false, ease(s, 2.4)),
  },
  {
    name: "All 10 changed facts", lane: "RESULT", seconds: 6.5, chips: ["after the change"],
    caption: "Systems that search nearly always give the new answer. Fine-tuning alone never does. It learned only some facts, and those are now old.",
    draw(s, { systems }) {
      const key = (x, colour, words) => `<rect x="${x}" y="104" width="18" height="18" rx="4" fill="${colour}"/>` + text(x + 26, 120, words, { size: 19, fill: C.soft });
      return key(70, C.blue, "New answer") + key(230, C.orange, "Old answer") + key(390, C.line, "Another answer, or none")
        + systems.map(({ name, versions }, i) => {
          const { right, old } = versions[2].kinds.changed;
          const y = 146 + i * 76;
          const grow = ease(s, 0.3 + i * 0.5, 0.8);
          const part = (from, share, colour) => (share ? `<rect x="${70 + 460 * from}" y="${y + 24}" width="${Math.max(460 * share * grow - 2, 0)}" height="24" rx="4" fill="${colour}"/>` : "");
          return text(70, y + 14, name, { size: 21, weight: 700 }) + `<rect x="70" y="${y + 24}" width="460" height="24" rx="4" fill="${C.line}" opacity="0.5"/>`
            + part(0, right, C.blue) + part(right, old, C.orange)
            + text(544, y + 43, `${(right * 10).toFixed(right * 10 % 1 ? 1 : 0)} of 10 new`, { size: 20, weight: 700, opacity: grow });
        }).join("");
    },
  },
  {
    name: "All 36 questions", lane: "", seconds: 6.5, chips: ["line = 95% interval"],
    caption: "Searching clearly beats remembering here. The systems that search are too close to call.",
    draw: (s, { systems }) => systems.map(({ name, versions }, i) => {
      const { right, interval: [low, high] } = versions[2];
      const y = 108 + i * 84;
      const grow = ease(s, 0.3 + i * 0.4, 0.8);
      const x = (share) => 70 + 480 * share;
      return text(70, y + 16, name, { size: 21, weight: 700 }) + `<rect x="70" y="${y + 28}" width="480" height="24" rx="4" fill="${C.card}"/>`
        + `<rect x="70" y="${y + 28}" width="${480 * right * grow}" height="24" rx="4" fill="${C.blue}"/>`
        + (high ? `<path d="M${x(low)} ${y + 40}H${x(high)}M${x(low)} ${y + 32}v16M${x(high)} ${y + 32}v16" stroke="${C.ink}" stroke-width="3" opacity="${grow}"/>` : "")
        + text(564, y + 48, `${Math.round(right * 100)}% right`, { size: 21, weight: 700, opacity: grow });
    }).join(""),
  },
];

export const FACT_FILM = { scenes: factScenes, lanes: { CHANGE: "THE CHANGE", ASK: "ASK AGAIN", RESULT: "OUR OWN TEST" } };

// The steps of the second film: from the least work to the most.
const STAIRS = [["Prompt", "Say it better"], ["RAG", "Look it up"], ["Agentic RAG", "Look again"], ["Fine-tuning", "Practise"]];

// The staircase. Steps up to "on" are lit, and the current one glows.
const stairs = (s, on) => STAIRS.map(([name, plain], i) => {
  const [x, y] = [40 + i * 162, 452 - i * 62];
  const come = i < on ? 1 : i === on ? ease(s, 0.3) : 0;
  const now = i === on;
  return box(x, y, 154, 530 - y, { r: 10, stroke: come ? (now ? C.moon : C.accent) : C.line, fill: now ? C.glow : C.card, opacity: mix(0.35, 1, come) })
    + text(x + 77, y + 34, name, { size: 19, weight: 700, anchor: "middle", fill: now ? C.moon : C.ink, opacity: mix(0.4, 1, come) })
    + text(x + 77, y + 60, plain, { size: 17, anchor: "middle", fill: C.soft, opacity: mix(0.4, 1, come) });
}).join("");

const stair = (on, name, problem, fix, caption, chips) => ({
  name, caption, chips, lane: "", seconds: 5,
  draw: (s) => stairs(s, on) + group(ease(s, 0.8), text(40, 138, problem, { size: 23, weight: 700, fill: C.bad }))
    + group(ease(s, 1.6), text(40, 176, fix, { size: 23, weight: 700, fill: C.good })),
});

const chooseScenes = [
  stair(0, "Start with the prompt", "“The answers are too long.”", "→ Ask for one sentence. Show an example.",
    "Write clear instructions and add a few good examples. It costs almost nothing, and it is often enough.", ["few-shot prompting"]),
  stair(1, "Is a fact missing?", "“It does not know our rooms.”", "→ Let it look them up.",
    "Use RAG when answers depend on your documents. If they are only a few pages, put them all in the prompt.", ["RAG", "long context"]),
  stair(2, "Is one search not enough?", "“It finds the visit, not who covers.”", "→ Let it search again.",
    "An agent can use the first result to search again. It needs a model that is good at calling tools.", ["tool calling"]),
  stair(3, "Is the behaviour wrong?", "“It never keeps to our format.”", "→ Train on good answers.",
    "Fine-tune when the prompt is not enough for a style, format or skill. Keep changing facts in RAG.", ["SFT", "LoRA"]),
  {
    name: "Climb only if you need to", lane: "", seconds: 6, chips: [],
    caption: "Each step is more work. Test with your own questions, and go up only when they still fail.",
    draw: (s) => stairs(9, 4) + `<path d="M60 424 L590 214" stroke="${C.moon}" stroke-width="4" stroke-dasharray="8 7" marker-end="url(#tip)" opacity="${ease(s, 0.6)}"/>`
      + group(ease(s, 1.2), text(40, 138, "More work, more to look after", { size: 23, weight: 700, fill: C.moon }))
      + group(ease(s, 2), text(40, 176, "You can also combine them: RAG for facts, tuning for style", { size: 21, fill: C.soft })),
  },
];

export const CHOOSE_FILM = { scenes: chooseScenes, lanes: {} };
