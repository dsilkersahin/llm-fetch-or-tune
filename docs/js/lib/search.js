// The three searches on the Search page: keywords, meaning, and a mix of both ("hybrid").
import { bm25 } from "./bm25.js";
import { cosine, textVector } from "./vectors.js";

export function pageText(page) {
  return [page.codename, ...page.sections.flatMap((section) => section.sentences)].join(" ");
}

// Best score first. A page with a score of 0 was not found at all, so it is left out.
// Equal scores keep the handbook order.
export function rank(scores) {
  return scores
    .map((score, page) => ({ page, score }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score);
}

// Weighted reciprocal rank fusion: merge two lists using positions, not scores.
// balance 0 = keywords only, 1 = meaning only. 60 is the usual constant.
export function mergeByRank(keywordList, meaningList, balance, constant = 60) {
  const scores = new Map();
  for (const [list, weight] of [[keywordList, 1 - balance], [meaningList, balance]]) {
    list.forEach((hit, position) => {
      scores.set(hit.page, (scores.get(hit.page) ?? 0) + weight / (constant + position + 1));
    });
  }
  return [...scores]
    .map(([page, score]) => ({ page, score }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.page - b.page);
}

export function searchAll(question, texts, dictionary, balance) {
  const keywordScores = bm25(question, texts);
  const asked = textVector(question, dictionary);
  const keyword = rank(keywordScores.map((s) => s.score))
    .map((hit) => ({ ...hit, matched: keywordScores[hit.page].matched }));
  const meaning = rank(texts.map((text) => cosine(asked, textVector(text, dictionary))));
  return { keyword, meaning, hybrid: mergeByRank(keyword, meaning, balance) };
}

// The pages that hold the evidence for a question, as numbers.
export function neededPages(question, pages) {
  return [...new Set(question.evidence.map((e) => pages.findIndex((page) => page.id === e.page)))];
}

// Found means: every page that holds evidence is among the first k results.
export function isFound(list, neededPages, k) {
  const top = list.slice(0, k).map((hit) => hit.page);
  return neededPages.every((page) => top.includes(page));
}
