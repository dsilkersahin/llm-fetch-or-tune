// Agentic RAG as two films: searching again, and knowing when to stop.
// The searches are real. The decisions are scripted, as on the pages.
import { C, arrow, box, ease, group, mix, panel, text, wrap } from "./film-kit.js";
import { MISSING, runAgent, twoStepPlan } from "./lib/agent.js";
import { sectionSearch } from "./lib/prompt.js";

const K = 3;
export const LIMIT = 4;

export function agentStory({ pages, questions, dictionary }) {
  const question = questions.find((q) => q.id === "q49");
  const search = sectionSearch(pages, dictionary);
  return {
    question, pages,
    run: runAgent(twoStepPlan(question, pages), search, { k: K, maxSearches: 2 }),
    lost: runAgent(MISSING.plan, search, { k: K, maxSearches: LIMIT }),
  };
}

const PHASES = ["Reason", "Act", "Observe"];
const strip = (active) => PHASES.map((name, i) => {
  const on = i === active;
  return box(22 + i * 230, 106, 206, 42, { r: 21, fill: on ? C.moon : C.card, stroke: on ? C.moon : C.line })
    + text(125 + i * 230, 135, name, { size: 22, weight: 700, anchor: "middle", fill: on ? C.sky : C.soft })
    + (i < 2 ? arrow(231 + i * 230, 127, 247 + i * 230, 127) : "");
}).join("");

// The words of a tool call, written one letter at a time.
function toolCall(query, y, shown) {
  const lines = ["search_handbook(", ...wrap(`"${query}"`, 40).map((line) => `  ${line}`), ")"];
  let left = Math.round(lines.join("").length * shown);
  return box(70, y, 580, 40 + lines.length * 28, { stroke: C.accent }) + lines.map((line, i) => {
    const part = line.slice(0, Math.max(left, 0));
    left -= line.length;
    return text(90 + (line.startsWith("  ") ? 24 : 0), y + 36 + i * 28, part.trimStart(), { size: 19, mono: true, fill: C.accent });
  }).join("");
}

function results(turn, y, s) {
  return turn.hits.map((hit, i) => {
    const own = hit.text.includes(turn.goal);
    const before = turn.hits.slice(0, i).some((other) => other.text.includes(turn.goal));
    const top = y + i * 48 + (before ? 34 : 0);
    return group(ease(s, i * 0.35, 0.4), box(70, top, 580, own ? 76 : 42, { stroke: own ? C.moon : C.line, r: 10 })
      + text(88, top + 28, `${i + 1}. ${hit.title.replace(/ \(.*\)/, "")}`, { size: 20, weight: own ? 700 : 400 })
      + (own ? text(88, top + 59, turn.goal, { size: 16, fill: C.moon }) : ""));
  }).join("");
}

function search(s, turn) {
  return strip(1) + toolCall(turn.query, 162, ease(s, 0.1, 1.2))
    + text(382, 345, "Hybrid search, k = 3", { size: 20, weight: 700, opacity: ease(s, 1.4, 0.4) })
    + group(ease(s, 1.5, 0.4), arrow(360, 322, 360, 352)) + results(turn, 362, s - 2);
}

// A place for a fact: empty and dashed, or filled in.
const slot = (y, name, sentence, shown) => `<rect x="70" y="${y}" width="580" height="74" rx="14" fill="${C.card}" fill-opacity="${shown}" stroke="${shown > 0.5 ? C.moon : C.soft}" stroke-width="2"${shown > 0.5 ? "" : ` stroke-dasharray="8 7"`}/>`
  + text(90, y + 29, name, { size: 19, weight: 700, fill: shown > 0.5 ? C.moon : C.soft })
  + text(90, y + 57, sentence, { size: 17, opacity: shown }) + text(620, y + 48, "?", { size: 32, weight: 700, anchor: "end", fill: C.soft, opacity: 1 - shown });

// The loop itself. turns: how far the dot has gone round.
function wheel(cx, cy, r, turns) {
  const at = (share) => [cx + r * Math.sin(share * 2 * Math.PI), cy - r * Math.cos(share * 2 * Math.PI)];
  const [x, y] = at(turns);
  const now = Math.floor(((turns % 1) + 1 / 6) * 3) % 3;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.line}" stroke-width="5"/>`
    + `<circle cx="${x}" cy="${y}" r="12" fill="${C.moon}"/>`
    + PHASES.map((name, i) => {
      const [px, py] = at(i / 3);
      const on = i === now;
      return box(px - 66, py - 24, 132, 48, { r: 24, fill: on ? C.moon : C.card, stroke: on ? C.moon : C.accent })
        + text(px, py + 8, name, { size: 22, weight: 700, anchor: "middle", fill: on ? C.sky : C.ink });
    }).join("");
}

const searchScenes = [
  {
    name: "A two-step question", lane: "", seconds: 4, chips: ["multi-hop question"],
    caption: "This question needs two facts, and they are on two different pages.",
    draw: (s, { question }) => panel(112, 104, "QUESTION", wrap(question.question, 48), { stroke: C.accent, opacity: ease(s, 0.1) })
      + group(ease(s, 1.1), slot(256, "FACT 1", "", 0)) + group(ease(s, 1.6), slot(350, "FACT 2", "", 0)),
  },
  {
    name: "Reason", lane: "ONE", seconds: 5, chips: ["tool call"],
    caption: "The LLM decides what to do. It writes a tool call: a request to run a search.",
    draw: (s, { run }) => strip(0) + panel(172, 82, "THE LLM", ["I need the clinic's handbook for this."], { opacity: ease(s, 0.2) })
      + group(ease(s, 1.1, 0.3), arrow(360, 260, 360, 288)) + group(ease(s, 1.3, 0.3), toolCall(run.searches[0].query, 300, ease(s, 1.5, 2))),
  },
  {
    name: "Act", lane: "ONE", seconds: 5, chips: ["top_k = 3", "hybrid search"],
    caption: "The program runs the search and gives back the top 3 chunks. One holds the first fact.",
    draw: (s, { run }) => search(s, run.searches[0]),
  },
  {
    name: "Observe", lane: "ONE", seconds: 5, chips: ["enough context?"],
    caption: "Is this enough? No. The room is borrowed from Marble, but which room is that?",
    draw: (s, { run }) => strip(2) + slot(172, "FACT 1", run.searches[0].goal, ease(s, 0.3)) + slot(262, "FACT 2", "", 0)
      + group(ease(s, 1.4), text(360, 396, "Enough?", { size: 30, weight: 700, anchor: "middle" }))
      + group(ease(s, 2.2), box(230, 420, 260, 62, { r: 31, stroke: C.bad }) + text(360, 460, "No, search again", { size: 24, weight: 700, anchor: "middle", fill: C.bad })),
  },
  {
    name: "Search again", lane: "TWO", seconds: 5.5, chips: ["new query", "top_k = 3"],
    caption: "The first result gave it a name to look for. It writes a new query, and finds the second fact.",
    draw: (s, { run }) => search(s, run.searches[1]),
  },
  {
    name: "Answer", lane: "TWO", seconds: 5, chips: ["2 searches"],
    caption: "Now it has both facts. Only now does it answer.",
    draw: (s, { run, question }) => slot(112, "FACT 1", run.searches[0].goal, 1) + slot(202, "FACT 2", run.searches[1].goal, ease(s, 0.3))
      + arrow(360, 282, 360, 308, ease(s, 1.1, 0.3)) + group(ease(s, 1.2), box(270, 314, 180, 62, { stroke: C.accent }) + text(360, 355, "LLM", { size: 28, weight: 700, anchor: "middle" }))
      + arrow(360, 382, 360, 408, ease(s, 1.9, 0.3))
      + group(ease(s, 2.2), box(170, 416, 380, 84, { fill: C.moon, stroke: C.moon }) + text(360, 469, question.answer, { size: 34, weight: 700, anchor: "middle", fill: C.sky })),
  },
  {
    name: "Agentic RAG", lane: "", seconds: 6, chips: [],
    caption: "Reason, act, observe, and go round again until there is enough.",
    draw: (s) => wheel(360, 320, 130, ease(s, 0.4, 4.6) * 2)
      + text(360, 328, s > 5 ? "Answer" : s > 2.7 ? "Turn 2" : "Turn 1", { size: 30, weight: 700, anchor: "middle", fill: s > 5 ? C.moon : C.ink })
      + text(360, 520, "Plain RAG goes round once. An agent decides.", { size: 22, anchor: "middle", fill: C.soft }),
  },
];

const stopScenes = [
  {
    name: "Nothing to find", lane: "", seconds: 5, chips: ["12 pages"],
    caption: "The handbook says nothing about prices. But the agent does not know that yet.",
    draw(s, { pages }) {
      const light = (s - 1) / 0.22;
      return panel(112, 82, "QUESTION", [MISSING.question], { stroke: C.accent })
        + pages.map((page, i) => {
          const [x, y] = [70 + (i % 4) * 148, 222 + Math.floor(i / 4) * 96];
          const on = Math.max(0, 1 - Math.abs(light - i) / 1.5);
          return box(x, y, 136, 82, { stroke: on > 0.3 ? C.accent : C.line, fill: on > 0.3 ? C.glow : C.card })
            + text(x + 68, y + 48, page.codename, { size: 18, anchor: "middle", weight: 600, opacity: light > i ? 0.45 : 1 });
        }).join("");
    },
  },
  {
    name: "Going in circles", lane: "", seconds: 6, chips: ["same 3 chunks each time"],
    caption: "It changes the query, then repeats itself. The same three chunks come back every time.",
    draw: (s, { lost }) => wheel(190, 315, 100, Math.max(s - 0.4, 0) / 1.35)
      + lost.searches.map((turn, i) => {
        const y = 136 + i * 98;
        return group(ease(s, 0.5 + i * 1.3, 0.4), box(390, y, 308, 84) + text(408, y + 30, `Search ${i + 1}`, { size: 19, weight: 700, fill: C.accent })
          + wrap(turn.query, 26).slice(0, 2).map((line, n) => text(408, y + 54 + n * 21, line, { size: 17, mono: false })).join(""));
      }).join(""),
  },
  {
    name: "The cost grows", lane: "", seconds: 5, chips: ["tokens add up"],
    caption: "Each turn, the LLM reads everything again. After 4 searches it has read 906 words.",
    draw(s, { lost }) {
      const most = lost.searches.at(-1).wordsRead;
      return `<line x1="90" x2="640" y1="480" y2="480" stroke="${C.soft}" stroke-width="2"/>` + lost.searches.map((turn, i) => {
        const h = 300 * (turn.wordsRead / most) * ease(s, 0.3 + i * 0.8, 0.7);
        const x = 130 + i * 135;
        return `<path d="M${x} 480 v${-Math.max(h - 6, 0)} q0 -6 6 -6 h58 q6 0 6 6 v${Math.max(h - 6, 0)} z" fill="${C.blue}" opacity="${h > 6 ? 1 : 0}"/>`
          + text(x + 35, 470 - h, turn.wordsRead, { size: 24, weight: 700, anchor: "middle", opacity: ease(s, 0.8 + i * 0.8, 0.3) })
          + text(x + 35, 512, `Search ${i + 1}`, { size: 19, anchor: "middle", fill: C.soft });
      }).join("") + text(90, 130, "Words read so far", { size: 22, weight: 700 });
    },
  },
  {
    name: "Rules that stop it", lane: "", seconds: 5.5, chips: ["guardrails"],
    caption: "Use more than one stop rule. One of them should always be a hard limit.",
    draw: (s) => [["max_iterations = 4", "A hard limit on the number of turns"], ["no new results", "Stop when a search brings nothing new"],
      ["token_budget", "Stop when it has read too much"]].map(([name, plain], i) => {
      const y = 122 + i * 132;
      const on = ease(s, 1.2 + i * 1.1, 0.3);
      return group(ease(s, 0.2 + i * 0.3), box(70, y, 580, 108, { stroke: on > 0.5 ? C.good : C.line })
        + text(94, y + 45, name, { size: 24, mono: true, weight: 700 }) + text(94, y + 80, plain, { size: 20, fill: C.soft })
        + `<path d="M585 ${y + 54} l14 15 l26 -32" fill="none" stroke="${C.good}" stroke-width="6" stroke-linecap="round" opacity="${on}"/>`);
    }).join(""),
  },
  {
    name: "Know when to stop", lane: "", seconds: 5, chips: [],
    caption: "At its limit, a good agent stops, and says that it could not find the answer.",
    draw: (s) => wheel(360, 255, 105, 4 * ease(s, 0, 1.8))
      + group(ease(s, 1.8, 0.4), text(360, 265, "STOP", { size: 34, weight: 700, anchor: "middle", fill: C.bad }))
      + group(ease(s, 2.4), box(70, 430, 580, 84, { fill: C.moon, stroke: C.moon })
        + text(360, 481, "I could not find this in the handbook.", { size: 25, weight: 700, anchor: "middle", fill: C.sky })),
  },
];

const lanes = { ONE: "TURN 1", TWO: "TURN 2" };
export const SEARCH_FILM = { scenes: searchScenes, lanes };
export const STOP_FILM = { scenes: stopScenes, lanes };
// Both parts in one film, for the GIF.
export const AGENT_FILM = { scenes: [...searchScenes.slice(0, -1), ...stopScenes.slice(0, -1), searchScenes.at(-1), stopScenes.at(-1)], lanes };
