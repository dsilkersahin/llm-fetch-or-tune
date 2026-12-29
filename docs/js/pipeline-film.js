// The RAG pipeline as one film. Every frame is worked out from the time alone, so the page
// and the GIF (tools/make-gif.mjs) show exactly the same pictures.
import { embedText, makeChunks } from "./lib/pipeline.js";
import { INSTRUCTION } from "./lib/prompt.js";
import { cosine, textVector } from "./lib/vectors.js";

const C = { sky: "#11152a", card: "#1f2750", line: "#46508a", ink: "#eceefa", soft: "#aab1d0", moon: "#f0c24b", accent: "#a9b6ff", good: "#6fd79c" };
export const FILM = { question: "q14", chunkSize: 40, k: 3 };
const WIDE = 720;

// 0 before the start, 1 after the end, smooth in between.
const ease = (s, start, length = 0.7) => {
  const x = Math.min(Math.max((s - start) / length, 0), 1);
  return x * x * (3 - 2 * x);
};
const mix = (from, to, share) => from + (to - from) * share;
const safe = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const text = (x, y, words, { size = 24, fill = C.ink, weight = 400, anchor = "start", mono = false, opacity = 1 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}" opacity="${opacity}"${mono ? ` font-family="ui-monospace, Menlo, Consolas, monospace"` : ""}>${safe(words)}</text>`;
const box = (x, y, w, h, { fill = C.card, stroke = C.line, opacity = 1, r = 14 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2" opacity="${opacity}"/>`;
const group = (opacity, content, x = 0, y = 0) => `<g opacity="${opacity}" transform="translate(${x} ${y})">${content}</g>`;
const arrow = (x1, y1, x2, y2, opacity = 1) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.soft}" stroke-width="3" marker-end="url(#tip)" opacity="${opacity}"/>`;

function wrap(words, length) {
  const lines = [""];
  for (const word of words.split(" ")) {
    if (`${lines.at(-1)} ${word}`.trim().length > length) lines.push("");
    lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
  }
  return lines;
}

// Everything the film shows is calculated here from the real data.
export function filmStory({ pages, questions, dictionary }) {
  const question = questions.find((q) => q.id === FILM.question);
  const [{ page: pageId, sentence }] = question.evidence;
  const page = pages.find((p) => p.id === pageId);
  const chunks = makeChunks(pages, { size: FILM.chunkSize, overlapShare: 0, atHeadings: true });
  const asked = textVector(question.question, dictionary);
  const vectors = chunks.map((chunk) => textVector(embedText(chunk), dictionary));
  // On the map, the distance from the middle is 1 minus the cosine similarity to the question.
  const points = vectors.map((vector, i) => {
    const similarity = cosine(asked, vector);
    const angle = (i / vectors.length) * 2 * Math.PI - Math.PI / 2;
    const away = 195 * (1 - similarity);
    return { i, similarity, x: 360 + away * Math.cos(angle), y: 300 + away * Math.sin(angle) };
  });
  const target = chunks.findIndex((chunk) => chunk.text.includes(sentence));
  const top = [...points].sort((a, b) => b.similarity - a.similarity).slice(0, FILM.k);
  return { question, sentence, page, pages, chunks, asked, vectors, points, target, top };
}

// A vector as a row of cells: the brighter the cell, the bigger the number.
function vectorRow(vector, y, shown) {
  const cell = 28;
  const most = Math.max(...vector);
  const cells = vector.map((value, i) => {
    const on = ease(shown * vector.length, i, 1);
    return `<rect x="${360 - (vector.length * cell) / 2 + i * cell}" y="${y}" width="24" height="44" rx="5" fill="${value ? C.moon : C.card}" stroke="${C.line}" opacity="${on * (value ? 0.35 + 0.65 * (value / most) : 1)}"/>`;
  }).join("");
  const from = Math.max(vector.findIndex((value) => value > 0) - 1, 0);
  const numbers = vector.slice(from, from + 4).map((value) => value.toFixed(2)).join(", ");
  return cells + text(360, y + 86, `[ … ${numbers}, … ]`, { anchor: "middle", mono: true, opacity: ease(shown, 0.6, 0.4) });
}

function embedding(s, label, lines, vector, note) {
  const move = ease(s, 0.6, 1);
  const inside = ease(s, 1.3, 0.4);
  const card = box(70, 0, 580, 96, { stroke: C.moon }) + text(90, 32, label, { size: 20, fill: C.moon, weight: 700 })
    + lines.map((line, i) => text(90, 58 + i * 25, line, { size: 20 })).join("");
  const glow = ease(s, 1.4, 0.3) * (1 - ease(s, 2.3, 0.5));
  // The card stays where it is, and a copy of it goes into the model.
  return group(1, card, 0, 104) + arrow(360, 204, 360, 242, ease(s, 0.6, 0.3)) + group(1 - inside, card, 0, mix(104, 200, move))
    + box(190, 250, 340, 80, { fill: glow > 0.1 ? "#33407f" : C.card, stroke: C.accent })
    + text(360, 299, "Embedding model", { size: 28, weight: 700, anchor: "middle" })
    + arrow(360, 336, 360, 372, ease(s, 1.8, 0.3))
    + vectorRow(vector, 386, ease(s, 1.9, 1.3))
    + text(360, 512, note, { size: 20, fill: C.soft, anchor: "middle", opacity: ease(s, 3, 0.4) });
}

function map(story, dot) {
  return [65, 130, 195].map((r) => `<circle cx="360" cy="300" r="${r}" fill="none" stroke="${C.line}" stroke-dasharray="3 7"/>`).join("")
    + story.points.map(dot).join("");
}

const star = (scale) => `<g transform="translate(360 300) scale(${scale})"><circle r="17" fill="${C.accent}"/><text y="8" text-anchor="middle" font-size="24" font-weight="700" fill="${C.sky}">?</text></g>`;

const chunkName = (chunk) => chunk.title.replace(/ \(.*\)/, "");

export const SCENES = [
  {
    name: "Chunking", lane: "INDEXING", seconds: 5, chips: ["chunk_size = 40", "chunk_overlap = 0"],
    caption: "Cut the documents into chunks. Our 12 handbook pages become 60 chunks.",
    draw(s, { page, sentence, pages, chunks }) {
      const apart = ease(s, 1.2, 1);
      const cards = page.sections.map((section, i) => {
        const has = section.sentences.includes(sentence);
        const y = mix(130 + i * 68, 112 + i * 80, apart);
        const lit = has ? ease(s, 2.4, 0.5) : 0;
        return box(mix(150, 90, apart), y, mix(420, 540, apart), 68, { stroke: lit > 0.5 ? C.moon : C.line, r: mix(0, 14, apart) })
          + text(mix(170, 112, apart), y + 28, section.heading, { size: 22, weight: 700, fill: lit > 0.5 ? C.moon : C.ink })
          + (has ? text(112, y + 54, sentence, { size: 16.5, opacity: lit }) : "")
          + `<rect x="${mix(170, 112, apart)}" y="${y + 44}" width="${mix(300, 400 - i * 30, apart)}" height="7" rx="3" fill="${C.line}" opacity="${1 - lit}"/>`;
      }).join("");
      return cards + text(650, 316, `×${pages.length}`, { size: 30, fill: C.soft, weight: 700, opacity: 1 - apart })
        + text(360, 538, `${pages.length} pages → ${chunks.length} chunks`, { size: 22, anchor: "middle", fill: C.soft, opacity: ease(s, 2.2, 0.4) });
    },
  },
  {
    name: "Embedding", lane: "INDEXING", seconds: 5, chips: ["embedding_model", "23 dimensions"],
    caption: "Turn each chunk into an embedding: a list of numbers that stands for its meaning.",
    draw: (s, { chunks, target, vectors, sentence }) => embedding(s, `CHUNK · ${chunkName(chunks[target])}`,
      wrap(sentence, 50), vectors[target], "Ours has 23 numbers. Real ones have hundreds or more."),
  },
  {
    name: "Vector database", lane: "INDEXING", seconds: 4, chips: ["60 vectors", "done once"],
    caption: "Store every embedding in a vector database. The index is now ready for questions.",
    draw: (s, story) => map(story, ({ i, x, y }) => {
      const come = ease(s, 0.2 + i * 0.035, 0.6);
      const own = i === story.target;
      return `<circle cx="${mix(360, x, come)}" cy="${mix(520, y, come)}" r="${own ? 10 : 7}" fill="${own ? C.moon : C.soft}" opacity="${come}"/>`;
    }),
  },
  {
    name: "Query embedding", lane: "QUERY", seconds: 5, chips: ["same embedding_model"],
    caption: "A question arrives. The same embedding model turns it into numbers too.",
    draw: (s, { question, asked }) => embedding(s, "QUESTION", wrap(question.question, 50), asked,
      "Same model, so the two lists can be compared."),
  },
  {
    name: "Retrieval", lane: "QUERY", seconds: 6, chips: ["top_k = 3", "cosine similarity"],
    caption: "Find the nearest chunks. k = 3 keeps the best three. Hybrid search adds BM25 keywords here.",
    draw(s, story) {
      const last = story.top.at(-1);
      const reach = 195 * (1 - last.similarity) + 12;
      const grow = ease(s, 0.8, 1.4);
      const small = ease(s, 2.4, 0.7);
      const circle = map(story, ({ i, x, y }) => {
        const own = i === story.target;
        const near = story.top.some((hit) => hit.i === i) && grow > 0.95;
        return (near ? `<line x1="360" y1="300" x2="${x}" y2="${y}" stroke="${C.moon}" stroke-width="2"/>` : "")
          + `<circle cx="${x}" cy="${y}" r="${near ? 11 : 7}" fill="${own || near ? C.moon : C.soft}" opacity="${near || grow < 0.95 ? 1 : 0.4}"/>`;
      }) + `<circle cx="360" cy="300" r="${reach * grow}" fill="${C.accent}" fill-opacity=".12" stroke="${C.accent}" stroke-width="3"/>` + star(ease(s, 0.1, 0.5));
      const rows = story.top.map((hit, n) => {
        const own = hit.i === story.target;
        const y = 404 + n * 46;
        return group(ease(s, 2.9 + n * 0.45, 0.4), box(90, y, 540, 40, { stroke: own ? C.moon : C.line, r: 10 })
          + text(108, y + 28, `${n + 1}. ${chunkName(story.chunks[hit.i])}`, { size: 22, weight: own ? 700 : 400 })
          + text(612, y + 28, hit.similarity.toFixed(2), { size: 22, mono: true, anchor: "end", fill: own ? C.moon : C.soft }));
      }).join("");
      const scale = mix(1, 0.7, small);
      return `<g transform="translate(${360 * (1 - scale)} ${mix(0, 45, small)}) scale(${scale})">${circle}</g>${rows}`;
    },
  },
  {
    name: "Augmentation", lane: "QUERY", seconds: 5, chips: ["context window", "k = 3 chunks"],
    caption: "Build the prompt: instructions, the retrieved chunks, and the question.",
    draw(s, { top, chunks, target, sentence, question }) {
      const part = (n, y, h, label, content) => {
        const come = ease(s, 0.3 + n * 0.8, 0.6);
        return group(come, box(70, y, 580, h) + text(90, y + 28, label, { size: 19, weight: 700, fill: C.accent }) + content, mix(80, 0, come));
      };
      const lines = (words, y, length = 50) => wrap(words, length).map((line, i) => text(90, y + i * 27, line, { size: 20 })).join("");
      let y = 220;
      const context = top.map((hit) => {
        const own = hit.i === target;
        y += own ? 62 : 32;
        const top_ = y - (own ? 30 : 0);
        return text(90, top_, `• ${chunkName(chunks[hit.i])}`, { size: 21, fill: own ? C.ink : C.soft, weight: own ? 700 : 400 })
          + (own ? box(100, top_ + 10, 540, 32, { fill: C.moon, stroke: C.moon, r: 6 }) + text(108, top_ + 32, sentence, { size: 16, fill: C.sky, weight: 600 }) : "");
      }).join("");
      return part(0, 112, 94, "SYSTEM", lines(INSTRUCTION.split(". ")[0] + ".", 168, 54))
        + part(1, 214, 180, "CONTEXT", context.replaceAll(/ y="(\d+)"/g, (all, value) => ` y="${Number(value) + 24}"`))
        + part(2, 402, 100, "QUESTION", lines(question.question, 456, 50));
    },
  },
  {
    name: "Generation", lane: "QUERY", seconds: 6, chips: ["temperature = 0"],
    caption: "The LLM reads the prompt and writes the answer, one token at a time.",
    draw(s, { question, chunks, target }) {
      const inside = ease(s, 0.5, 0.9);
      const words = `Bring ${question.answer}.`.split(" ");
      const shown = Math.floor(Math.max(s - 1.7, 0) / 0.28);
      const glow = s > 1.3 && shown <= words.length;
      const lines = wrap(words.slice(0, shown).join(" "), 32);
      const prompt = box(250, 0, 220, 52, { stroke: C.accent }) + text(360, 34, "Prompt", { anchor: "middle", weight: 700 });
      return group(1, prompt, 0, 104) + arrow(360, 160, 360, 188, ease(s, 0.4, 0.3)) + group(1 - inside, prompt, 0, mix(104, 210, inside))
        + box(230, 196, 260, 96, { fill: glow ? "#33407f" : C.card, stroke: C.accent })
        + text(360, 257, "LLM", { size: 38, weight: 700, anchor: "middle" })
        + arrow(360, 298, 360, 334, ease(s, 1.4, 0.3))
        + box(70, 346, 580, 110, { stroke: C.moon, opacity: ease(s, 1.5, 0.3) })
        + lines.map((line, i) => text(94, (lines.length > 1 ? 392 : 410) + i * 38, line, { size: 30, weight: 700, fill: C.moon })).join("")
        + text(360, 496, `Source: ${chunkName(chunks[target])}`, { size: 22, fill: C.good, anchor: "middle", opacity: ease(s, 1.9 + words.length * 0.28, 0.4) });
    },
  },
  {
    name: "RAG, end to end", lane: "", seconds: 6, chips: [],
    caption: "Index once. Then retrieve, augment and generate for every question.",
    draw(s) {
      const rows = [
        { label: "INDEXING · once", y: 112, items: ["Docs", "Chunk", "Embed", "Vector DB"] },
        { label: "QUERY · every question", y: 290, items: ["Question", "Embed", "Retrieve", ""] },
        { label: "", y: 424, items: ["Answer", "Generate", "Augment", ""] },
      ];
      const order = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [2, 2], [2, 1], [2, 0]];
      const [w, step] = [148, 176];
      const cards = order.map(([r, c], n) => {
        const { y, items } = rows[r];
        const on = ease(s, 0.2 + n * 0.32, 0.4);
        const end = n === order.length - 1;
        return box(22 + c * step, y + 34, w, 76, { stroke: end ? C.moon : C.accent, fill: end ? C.moon : C.card, opacity: mix(0.25, 1, on) })
          + text(22 + c * step + w / 2, y + 80, items[c], { size: 24, weight: 700, anchor: "middle", fill: end ? C.sky : C.ink, opacity: mix(0.25, 1, on) });
      }).join("");
      const joins = order.slice(1).map(([r, c], n) => {
        const [pr, pc] = order[n];
        const on = ease(s, 0.4 + n * 0.32, 0.3);
        const x = 22 + c * step;
        if (r === pr) return c > pc ? arrow(x - 24, rows[r].y + 72, x - 8, rows[r].y + 72, on) : arrow(x + w + 24, rows[r].y + 72, x + w + 8, rows[r].y + 72, on);
        return r === 2 ? arrow(x + w / 2, rows[1].y + 114, x + w / 2, rows[2].y + 26, on) : "";
      }).join("");
      // The vector database feeds retrieval.
      const feed = `<path d="M624 226 V362 H534" fill="none" stroke="${C.moon}" stroke-width="3" stroke-dasharray="6 6" marker-end="url(#tip)" opacity="${ease(s, 2.3, 0.4)}"/>`;
      return rows.map((row) => text(22, row.y + 18, row.label, { size: 20, weight: 700, fill: C.soft })).join("") + cards + joins + feed;
    },
  },
];

// One frame, as SVG. withCaption adds the text that the page prints above the picture.
export function frame(story, index, s, { withCaption = false } = {}) {
  const scene = SCENES[index];
  const stops = SCENES.length - 1;
  const last = index === stops;
  const rail = SCENES.slice(0, stops).map((_, i) => {
    const x = 30 + i * 32;
    return (i ? `<line x1="${x - 23}" y1="30" x2="${x - 9}" y2="30" stroke="${i <= index ? C.moon : C.line}" stroke-width="3"/>` : "")
      + `<circle cx="${x}" cy="30" r="${i === index ? 10 : 7}" fill="${i <= index ? C.moon : C.line}"/>`;
  }).join("");
  const lane = scene.lane === "INDEXING" ? "INDEXING · once" : scene.lane ? "QUERY · every question" : "";
  let x = 22;
  const chips = scene.chips.map((chip) => {
    const w = chip.length * 12.4 + 28;
    const html = box(x, 552, w, 36, { r: 18, stroke: C.accent }) + text(x + w / 2, 577, chip, { size: 20, mono: true, anchor: "middle", fill: C.accent });
    x += w + 12;
    return html;
  }).join("");
  const caption = withCaption ? wrap(scene.caption, 48).map((line, i) => text(22, 628 + i * 32, line, { size: 25 })).join("") : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${withCaption ? WIDE : 604}" font-family="ui-rounded, 'Nunito', 'Segoe UI', system-ui, sans-serif" aria-hidden="true">
    <defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${C.soft}"/></marker></defs>
    <rect width="${WIDE}" height="${WIDE}" fill="${C.sky}"/>${rail}
    ${text(698, 37, lane, { size: 20, weight: 700, anchor: "end", fill: C.soft })}
    ${text(20, 84, last ? scene.name : `${index + 1}. ${scene.name}`, { size: 36, weight: 700 })}
    ${scene.draw(s, story)}${chips}${caption}</svg>`;
}

// Play one scene in a place on the page. A new scene stops the one before it.
export function filmPlayer(place, story) {
  let running = 0;
  return (index) => {
    cancelAnimationFrame(running);
    const { seconds } = SCENES[index];
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place.innerHTML = frame(story, index, seconds);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const s = Math.min(Math.max((now - start) / 1000, 0), seconds);
      place.innerHTML = frame(story, index, s);
      if (s < seconds) running = requestAnimationFrame(tick);
    };
    tick(start);
  };
}
