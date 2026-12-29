// Build the prompt an LLM would read, and check whether the evidence is in it.
import { searchAll } from "./search.js";

export const INSTRUCTION = "Answer using only the handbook text below. If the answer is not there, say you do not know.";

// Each handbook section is one chunk. It starts with the page name, so it makes sense alone.
export function sectionChunks(pages) {
  return pages.flatMap((page) => page.sections.map((section) => ({
    title: `${page.codename} (${page.plain_name}), ${section.heading}`,
    text: section.sentences.join(" "),
  })));
}

// Hybrid search over all sections. Returns a function: question in, chunks out, best first.
export function sectionSearch(pages, dictionary) {
  const chunks = sectionChunks(pages);
  const texts = chunks.map((chunk) => `${chunk.title}: ${chunk.text}`);
  return (question) => searchAll(question, texts, dictionary, 0.5).hybrid.map((hit) => chunks[hit.page]);
}

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

// order: "best-first" or "best-last". The budget covers the handbook text only.
// Text past the budget is cut off at the end, wherever that falls.
export function buildContext(chunks, order, budget) {
  const ordered = order === "best-last" ? [...chunks].reverse() : chunks;
  let left = budget;
  return ordered.map((chunk) => {
    const words = `${chunk.title}: ${chunk.text}`.split(" ");
    const kept = words.slice(0, Math.max(left, 0)).join(" ");
    const cut = words.slice(Math.max(left, 0)).join(" ");
    left -= countWords(`${chunk.title}: ${chunk.text}`);
    return { title: chunk.title, kept, cut };
  });
}

// What happened to one evidence sentence on its way to the LLM.
export function evidenceState(sentence, chunks, context) {
  if (!chunks.some((chunk) => chunk.text.includes(sentence))) return "not-found";
  return context.some((part) => part.kept.includes(sentence)) ? "present" : "cut";
}
