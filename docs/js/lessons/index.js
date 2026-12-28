// The list of lessons. Set ready to true when a lesson file exists.
export const PARTS = [
  { name: "Look it up", lessons: [
    { n: 1, title: "Sounds sure, is wrong", about: "Why an LLM can state a wrong answer with confidence" },
    { n: 2, title: "Chunks", about: "How to cut up a document without cutting a fact in half" },
    { n: 3, title: "Search", about: "Why the right page can be missed, and what helps", ready: true },
    { n: 4, title: "Prompt and evidence", about: "What the LLM really gets to read" },
  ] },
  { name: "Learn it", lessons: [
    { n: 5, title: "LoRA and r", about: "How a small add-on can change a big model" },
    { n: 6, title: "Learning or memorising?", about: "When more training starts to hurt" },
    { n: 7, title: "Merging", about: "What happens when the add-on becomes part of the model" },
  ] },
  { name: "Make them work together", lessons: [
    { n: 8, title: "Tuning search", about: "Teaching search your company's own words" },
    { n: 9, title: "Agentic search: look again", about: "What to do when one search is not enough" },
    { n: 10, title: "The handbook changed", about: "Which systems keep up when a fact changes" },
    { n: 11, title: "Which one do I need?", about: "A short guide to choosing" },
  ] },
];

export const LESSONS = PARTS.flatMap((part) => part.lessons.map((lesson) => ({ ...lesson, part: part.name })));

export function isReady(n) {
  return Boolean(LESSONS.find((lesson) => lesson.n === n)?.ready);
}
