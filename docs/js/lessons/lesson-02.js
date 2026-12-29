// Chunks: how do you cut up a document?
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { chunkPage, isWhole } from "../lib/chunk.js";
import { slide } from "../motion.js";
import { player } from "../player.js";

export const FILM_FACT = "If its own room is full, a Biscuit visit borrows the Marble room.";
const UNCUT = { size: 1000, overlapShare: 0, atHeadings: false };

export const STEPS = [
  { options: UNCUT, caption: `This is one page of the clinic's handbook. Search works better with small pieces, called <strong>chunks</strong>. Watch the <mark>yellow fact</mark>.` },
  { options: { size: 20, overlapShare: 0, atHeadings: false }, caption: `Cut after every 20 words. The fact is now in two pieces, and neither piece makes sense alone.` },
  { options: { size: 20, overlapShare: 0.3, atHeadings: false }, caption: `<strong>Chunk overlap</strong> starts each piece with the end of the one before. The fact is whole again, but now there is more text to search.` },
  { options: { size: 60, overlapShare: 0, atHeadings: false }, caption: `Or make <strong>bigger pieces</strong>. The fact is whole, but each piece mixes many topics.` },
  { options: { size: 40, overlapShare: 0, atHeadings: true }, caption: `Or cut <strong>at the headings</strong>. The fact is whole, nothing is repeated, and each piece has one topic.` },
];

// The settings compared in "Learn more".
export const COMPARED = [
  { name: "20 words", size: 20, overlapShare: 0, atHeadings: false },
  { name: "20 words, 20% overlap", size: 20, overlapShare: 0.2, atHeadings: false },
  { name: "60 words", size: 60, overlapShare: 0, atHeadings: false },
  { name: "At headings, up to 40 words", size: 40, overlapShare: 0, atHeadings: true },
];

export const lesson = {
  question: "How do you cut up a document?",
  intro: `Search returns pieces, not whole documents. A bad cut can split a fact in two.`,
  tryIt: `Can you keep every fact in one piece? Then try to do it without repeating any text.`,
  remember: `Cut where the topic changes, not in the middle of a fact.`,
  more: `
    <h3>What are these called?</h3>
    <p>The pieces are ${term("chunk", "chunks")}, and cutting them is chunking. In most tools the two settings
    are called chunk_size and chunk_overlap (${term("overlap", "overlap")}).</p>
    <h3>How much does the cut matter?</h3>
    <p>Our questions need 71 facts from the handbook, one sentence each. This table counts how many stay
    in one piece.</p>
    <div id="scores"></div>
    <h3>Are headings always best?</h3>
    <p>No. Our sections are short and tidy. A long section still needs a size limit, and a scanned page may
    have no headings at all. Read 20 of your own chunks: if one makes no sense to you, it will not
    help the LLM.</p>
    <h3>What is simplified here?</h3>
    <p>We count words, and leave the headings out of the count. Real tools usually count
    ${term("token", "tokens")}. Keeping a fact whole is also only half the job: search still has to
    find it.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
  drawMore,
};

// Every sentence that answers one of our questions, without repeats.
export function factList(questions) {
  const facts = new Map();
  for (const { page, sentence } of questions.flatMap((q) => q.evidence)) facts.set(sentence, page);
  return [...facts].map(([sentence, page]) => ({ sentence, page }));
}

export function summary(pages, facts, options) {
  let whole = 0, chunkCount = 0, repeated = 0;
  for (const page of pages) {
    const chunks = chunkPage(page, options);
    chunkCount += chunks.length;
    repeated += chunks.reduce((sum, chunk) => sum + chunk.repeated, 0);
    whole += facts.filter((f) => f.page === page.id && isWhole(f.sentence, chunks)).length;
  }
  return { whole, chunkCount, repeated };
}

async function load() {
  const [{ pages }, { questions }] = await Promise.all([loadData("handbook"), loadData("questions")]);
  return { pages, facts: factList(questions) };
}

// Join neighbouring words that look the same into one piece of HTML.
function chunkHtml(chunk, facts, chunks) {
  const styleOf = ({ sentence }, i) => {
    if (facts.includes(sentence)) {
      if (chunk.words.filter((w) => w.sentence === sentence).length === sentence.split(" ").length) return "whole";
      if (!isWhole(sentence, chunks)) return "broken";
    }
    return i < chunk.repeated ? "repeated" : "";
  };
  const runs = [];
  chunk.words.forEach((item, i) => {
    const style = styleOf(item, i);
    const heading = i < chunk.repeated ? undefined : item.heading;
    const html = `<span class="word" data-key="${item.place}">${item.word}</span>`;
    const last = runs.at(-1);
    if (last && !heading && last.style === style && last.sentence === item.sentence) last.words.push(html);
    else runs.push({ style, heading, sentence: item.sentence, words: [html] });
  });
  return runs.map(({ style, heading, words }) => {
    const text = words.join(" ");
    const title = heading ? `<strong class="heading">${heading}</strong>` : "";
    if (style === "whole") return `${title}<mark>${text}</mark>`;
    return title + (style ? `<span class="${style}">${text}</span>` : text);
  }).join(" ");
}

function chunkList(page, options, facts) {
  const chunks = chunkPage(page, options);
  return chunks.map((chunk) => `<li>${chunkHtml(chunk, facts, chunks)}</li>`).join("");
}

const KEY = `<p class="key"><mark>Whole fact</mark> <span class="broken">Cut fact</span> <span class="repeated">Repeated text</span></p>`;

async function drawFilm(place) {
  const { pages } = await load();
  const page = pages.find((p) => p.id === "biscuit");
  place.innerHTML = `<div class="steps"></div><div class="stage">${KEY}<ol class="chunks"></ol></div>`;
  const list = place.querySelector(".chunks");
  player(place.querySelector(".steps"), STEPS, ({ options }) =>
    slide(list, () => { list.innerHTML = chunkList(page, options, [FILM_FACT]); }));
}

async function drawTry(place) {
  const { pages, facts } = await load();
  const page = pages.find((p) => p.id === "biscuit");
  const pageFacts = facts.filter((f) => f.page === page.id).map((f) => f.sentence);
  place.innerHTML = `
    <form class="controls">
      <label>Chunk size: <output name="sizeText"></output>
        <input type="range" name="size" min="10" max="60" step="5" value="20"></label>
      <label>Chunk overlap: <output name="overlapText"></output>
        <input type="range" name="overlap" min="0" max="50" step="10" value="0"></label>
      <label class="tick wide"><input type="checkbox" name="headings"> Also cut at every heading</label>
    </form>
    <p class="result" role="status"></p>
    <h3>One of the 12 pages</h3>
    ${KEY}<ol class="chunks"></ol>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const options = {
      size: Number(form.size.value),
      overlapShare: Number(form.overlap.value) / 100,
      atHeadings: form.headings.checked,
    };
    const { whole, repeated } = summary(pages, facts, options);
    const all = whole === facts.length;
    form.sizeText.value = `${options.size} words`;
    form.overlapText.value = `${form.overlap.value}%`;
    form.size.setAttribute("aria-valuetext", form.sizeText.value);
    form.overlap.setAttribute("aria-valuetext", form.overlapText.value);
    place.querySelector(".result").innerHTML = `<strong class="${all ? "found" : "missed"}">${all ? "✓" : "✗"}
      ${whole} of ${facts.length} facts are in one piece</strong>, counting all 12 pages. Repeated words: ${repeated}.`;
    place.querySelector(".chunks").innerHTML = chunkList(page, options, pageFacts);
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const { pages, facts } = await load();
  place.querySelector("#scores").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">How we cut</th><th scope="col">Whole facts</th><th scope="col">Chunks</th><th scope="col">Repeated words</th></tr></thead>
    <tbody>${COMPARED.map(({ name, ...options }) => {
      const { whole, chunkCount, repeated } = summary(pages, facts, options);
      return `<tr><th scope="row">${name}</th><td>${whole}/${facts.length}${bar(whole / facts.length)}</td>
        <td>${chunkCount}</td><td>${repeated}</td></tr>`;
    }).join("")}</tbody></table>`;
}
