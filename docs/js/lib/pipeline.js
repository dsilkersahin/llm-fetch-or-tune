// The whole RAG pipeline in one place: chunk, embed, retrieve, augment, generate.
import { chunkPage, chunkText } from "./chunk.js";
import { chances, pickWord, seededRandom } from "./nextword.js";
import { buildContext, evidenceState } from "./prompt.js";
import { searchAll } from "./search.js";
import { cosine, textVector } from "./vectors.js";

// Text in the prompt counts ten times as much as an everyday guess, as on the first page.
const CONTEXT_WEIGHT = 10;
const TRIES = 10;

// Every chunk starts with its page name. Cut at headings, it also gets the heading.
export function makeChunks(pages, options) {
  return pages.flatMap((page) => {
    let heading = "";
    return chunkPage(page, options).map((chunk) => {
      heading = chunk.words[0].heading ?? heading;
      const name = `${page.codename} (${page.plain_name})`;
      return { title: options.atHeadings ? `${name}, ${heading}` : name, text: chunkText(chunk) };
    });
  });
}

export const embedText = (chunk) => `${chunk.title}: ${chunk.text}`;

// guesses: [{ word, count }], what a model might say from everyday text alone.
export function runPipeline({ pages, dictionary, question, guesses }, settings) {
  const [{ sentence }] = question.evidence;
  const chunks = makeChunks(pages, settings);
  const ranked = searchAll(question.question, chunks.map(embedText), dictionary, 0.5)[settings.method];
  const hits = ranked.slice(0, settings.k).map(({ page, score }) => ({ ...chunks[page], score }));
  const context = buildContext(hits, settings.order, settings.budget);

  // Where the fact is now: split by chunking, not found, cut, or present in the prompt.
  const home = chunks.find((chunk) => chunk.text.includes(sentence));
  const state = home ? evidenceState(sentence, hits, context) : "split";

  const known = state === "present" ? [{ word: question.answer, count: CONTEXT_WEIGHT }] : [];
  const options = chances([...known, ...guesses], settings.temperature);
  const random = seededRandom(3);
  const tries = Array.from({ length: TRIES }, () => pickWord(options, random));

  const asked = textVector(question.question, dictionary);
  const stored = home && textVector(embedText(home), dictionary);
  return {
    chunks, hits, context, state, tries, asked, stored,
    similarity: stored ? cosine(asked, stored) : null,
    position: ranked.findIndex(({ page }) => chunks[page].text.includes(sentence)) + 1,
    right: tries.filter((word) => word === question.answer).length,
  };
}
