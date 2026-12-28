// Meaning search: turn each text into a list of numbers and compare directions.
import { words } from "./text.js";

// The vector of a text is the average of the vectors of its words.
// Words missing from our small hand-made dictionary are skipped.
export function textVector(text, dictionary) {
  const total = new Array(dictionary.concepts.length).fill(0);
  const known = words(text).filter((word) => Object.hasOwn(dictionary.words, word));
  for (const word of known) {
    for (const [concept, amount] of Object.entries(dictionary.words[word])) {
      total[dictionary.concepts.indexOf(concept)] += amount;
    }
  }
  return total.map((value) => value / Math.max(known.length, 1));
}

// Cosine similarity: 1 means same direction, 0 means nothing in common.
export function cosine(a, b) {
  const dot = (x, y) => x.reduce((sum, value, i) => sum + value * y[i], 0);
  const lengths = Math.sqrt(dot(a, a) * dot(b, b));
  return lengths === 0 ? 0 : dot(a, b) / lengths;
}
