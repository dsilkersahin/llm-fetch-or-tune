// BM25: keyword search. A page scores when it contains the exact words of the question.
import { words } from "./text.js";

// k1: how much repeating a word helps. b: how much long pages are held back.
// These are common default values.
export function bm25(question, texts, { k1 = 1.5, b = 0.75 } = {}) {
  const pages = texts.map(words);
  const averageLength = pages.reduce((sum, page) => sum + page.length, 0) / pages.length;
  const asked = [...new Set(words(question))];

  return pages.map((page) => {
    let score = 0;
    const matched = [];
    for (const word of asked) {
      const count = page.filter((w) => w === word).length;
      if (count === 0) continue;
      matched.push(word);
      // A word found on few pages is a better clue than a word found on all of them.
      const pagesWithWord = pages.filter((p) => p.includes(word)).length;
      const rarity = Math.log(1 + (pages.length - pagesWithWord + 0.5) / (pagesWithWord + 0.5));
      const lengthPenalty = 1 - b + (b * page.length) / averageLength;
      score += (rarity * count * (k1 + 1)) / (count + k1 * lengthPenalty);
    }
    return { score, matched };
  });
}
