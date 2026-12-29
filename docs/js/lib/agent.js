// An agent loop: search, look at the results, decide, search again.
// The searches are real. The decisions are scripted, because no LLM runs on this site.

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

// The handbook says nothing about prices. The rewordings are ours.
export const MISSING = {
  question: "How much does a Biscuit visit cost?",
  plan: [{ query: "How much does a Biscuit visit cost?", goal: null,
    retries: ["Biscuit visit price", "Biscuit visit fee"] }],
};

// The second search uses the name that the first fact points to.
export function twoStepPlan(question, pages) {
  const [first, second] = question.evidence;
  const { codename } = pages.find((page) => page.id === second.page);
  const next = second.sentence.includes(" leads every ")
    ? `Who leads ${codename} visits?` : `Which room do ${codename} visits go to?`;
  return [{ query: question.question, goal: first.sentence }, { query: next, goal: second.sentence }];
}

// plan: [{ query, goal }]. A goal is the sentence that this search has to find.
// If it is missing, the agent tries the "retries" of that step, then repeats the last query.
// stopWhenStuck: also stop when a search brings back nothing new.
export function runAgent(plan, search, { k, maxSearches, stopWhenStuck = false }) {
  const seen = new Set();
  const searches = [];
  let step = 0, tries = 0, wordsRead = 0, inContext = 0;

  while (step < plan.length && searches.length < maxSearches) {
    const { query: firstQuery, goal, retries = [] } = plan[step];
    const query = [firstQuery, ...retries][Math.min(tries, retries.length)];
    const hits = search(query).slice(0, k);
    const isNew = hits.some((hit) => !seen.has(hit));
    hits.forEach((hit) => seen.add(hit));
    // Each turn, the LLM reads everything collected so far once more.
    inContext += countWords(query) + hits.reduce((sum, hit) => sum + countWords(`${hit.title}: ${hit.text}`), 0);
    wordsRead += inContext;

    const found = goal !== null && hits.some((hit) => hit.text.includes(goal));
    searches.push({ query, hits, goal, found, isNew, wordsRead });
    if (found) { step += 1; tries = 0; } else tries += 1;
    if (!found && !isNew && stopWhenStuck) break;
  }
  return { searches, answered: step === plan.length, wordsRead };
}
