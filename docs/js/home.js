import { showPage } from "./data.js";
import { LESSONS, PARTS } from "./lessons/index.js";
import { finishedLessons } from "./progress.js";

showPage((main) => {
  const finished = finishedLessons();
  const next = LESSONS.find((l) => l.ready && !finished.includes(l.n)) ?? LESSONS.find((l) => l.ready);

  const row = (lesson) => {
    const text = `<span class="number">${lesson.n}</span>
      <span><strong>${lesson.title}</strong><span class="about">${lesson.about}</span></span>`;
    if (!lesson.ready) return `<li class="later"><div>${text}<span class="state">Coming later</span></div></li>`;
    const state = finished.includes(lesson.n) ? "✓ Finished" : "About 5 minutes";
    return `<li><a href="lesson.html?n=${lesson.n}">${text}<span class="state">${state}</span></a></li>`;
  };

  main.innerHTML = `
    <section class="hero">
      <h1>Should your LLM look it up, or learn it?</h1>
      <p class="lead">A new receptionist at the Moonwhisker clinic asks an LLM: "Which room is for
      Biscuit visits?" The LLM has never heard of them. You can let it <strong>search the
      handbook</strong>, or <strong>train it on the handbook</strong>. Find out what each choice
      gets right, and where it breaks.</p>
      <a class="button" href="lesson.html?n=${next.n}">Start lesson ${next.n}: ${next.title}</a>
    </section>
    ${PARTS.map((part) => `<section><h2>${part.name}</h2>
      <ol class="lessons">${part.lessons.map(row).join("")}</ol></section>`).join("")}`;
});
