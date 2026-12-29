import { showPage } from "./data.js";
import { CATEGORIES } from "./lessons/index.js";
import { finishedLessons } from "./progress.js";

showPage((main) => {
  const finished = finishedLessons();

  // A star marks the step that makes this method different.
  const flow = (steps) => `<ol class="flow">${steps.map((step) =>
    step.startsWith("*") ? `<li class="key-step">${step.slice(1)}</li>` : `<li>${step}</li>`).join("")}</ol>`;

  const topic = ({ n, title, about, ready }) => ready
    ? `<li><a href="lesson.html?n=${n}">${title}</a>${finished.includes(n) ? " ✓" : ""}<span>${about}</span></li>`
    : `<li>${title} <small>Coming later</small><span>${about}</span></li>`;

  main.innerHTML = `
    <section>
      <h1>Look it up, or learn it?</h1>
      <p class="lead">An LLM does not know your private facts. There are three main ways to help it.
      Start with RAG: it is the easiest to picture.</p>
      <a class="button" href="lesson.html?n=3">See how search works</a>
    </section>
    ${CATEGORIES.map((category) => `<section class="category">
      <div><h2>${category.name}</h2><p>${category.plain}</p></div>
      <div>${category.flow ? flow(category.flow) : ""}
        <ul class="topics">${category.topics.map(topic).join("")}</ul></div>
    </section>`).join("")}`;
});
