// The map of the site: categories, and the topics in each one.
// Set ready to true when the file lesson-<n>.js exists. n is only used in file names and links.
export const CATEGORIES = [
  {
    name: "RAG", plain: "Look it up, then answer.",
    flow: ["Question", "*Search the documents", "LLM reads what was found", "Answer"],
    topics: [
      { n: 1, title: "Made-up answers", about: "Why does an LLM make things up?", ready: true },
      { n: 2, title: "Chunks", about: "How do you cut up a document?", ready: true },
      { n: 3, title: "Search", about: "How does search find the right page?", ready: true },
      { n: 4, title: "Prompt", about: "What does the LLM really read?", ready: true },
      { n: 13, title: "The whole pipeline", about: "How does RAG work from end to end?", ready: true },
    ],
  },
  {
    name: "Agentic", plain: "Look, think, look again.",
    flow: ["Question", "Search", "*Enough? If not, search again", "Answer"],
    topics: [
      { n: 9, title: "Search again", about: "What if one search is not enough?", ready: true },
      { n: 12, title: "Know when to stop", about: "When should it stop looking?", ready: true },
    ],
  },
  {
    name: "Fine-tuning", plain: "Practise until it learns.",
    flow: ["Examples", "*Train the model", "Question", "Answer"],
    topics: [
      { n: 5, title: "LoRA", about: "How do you train a big model cheaply?", ready: true },
      { n: 6, title: "Learning or memorising", about: "Did it learn, or just memorise?", ready: true },
      { n: 7, title: "Merging", about: "What happens to the add-on afterwards?", ready: true },
      { n: 8, title: "Tuning search", about: "Can search learn your company's words?", ready: true },
      { n: 14, title: "The whole process", about: "How does fine-tuning work from end to end?", ready: true },
    ],
  },
  {
    name: "Choosing", plain: "Pick the one you need.",
    topics: [
      { n: 10, title: "When a fact changes", about: "Which methods keep up?", ready: true },
      { n: 11, title: "Which one do I need?", about: "Where should I start?", ready: true },
    ],
  },
];

export const LESSONS = CATEGORIES.flatMap((category) =>
  category.topics.map((topic) => ({ ...topic, category: category.name })));

export function isReady(n) {
  return Boolean(LESSONS.find((lesson) => lesson.n === n)?.ready);
}
