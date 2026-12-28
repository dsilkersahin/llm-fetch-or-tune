// Build a lesson page. Every lesson has the same seven parts, in the same order.
import { loadData, showPage } from "./data.js";
import { enableTerms } from "./glossary.js";
import { LESSONS, isReady } from "./lessons/index.js";
import { finishedLessons, setFinished } from "./progress.js";
import { settingsTable } from "./settings-table.js";

// A question with buttons. Picking one shows why it is right or wrong.
function choiceQuestion(place, { question, options }, onAnswer = () => {}) {
  place.innerHTML = `<p class="question">${question}</p>
    <div class="options">${options.map((o) => `<button type="button" aria-pressed="false">${o.text}</button>`).join("")}</div>
    <div class="feedback" role="status"></div>`;
  const buttons = [...place.querySelectorAll(".options button")];
  buttons.forEach((button, i) => button.addEventListener("click", () => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    const { right, why } = options[i];
    place.querySelector(".feedback").innerHTML = `<p><strong>${right ? "✓ Yes." : "✗ Not quite."}</strong> ${why}</p>`;
    onAnswer();
  }));
}

showPage(async (main) => {
  const n = Number(new URLSearchParams(location.search).get("n"));
  if (!isReady(n)) {
    main.innerHTML = `<h1>This lesson is not ready yet</h1><p><a href="index.html">See all lessons</a></p>`;
    return;
  }
  const info = LESSONS.find((l) => l.n === n);
  const [{ lesson }, { settings, sources }] = await Promise.all([
    import(`./lessons/lesson-${String(n).padStart(2, "0")}.js`), loadData("settings")]);
  document.title = `${info.title} · Look it up, or learn it?`;

  main.innerHTML = `
    <p class="crumb">${info.part} · Lesson ${n}</p>
    <h1>${info.title}</h1>
    <section><h2>The situation</h2>${lesson.situation}</section>
    <section id="guess"><h2>Your guess</h2><div></div></section>
    <section><h2>Try it</h2>${lesson.tryIt}<div id="figure"></div></section>
    <section><h2>What happened</h2>${lesson.whatHappened}</section>
    <section><h2>What the figure leaves out</h2>${lesson.leavesOut}</section>
    <section><h2>In real life</h2>${lesson.realLife}
      ${settingsTable(settings.filter((s) => s.lesson === n), sources)}</section>
    <section id="check"><h2>Check yourself</h2><div></div></section>
    <div class="finish"><button type="button" class="button" id="finish"></button>
      <a href="index.html">All lessons</a></div>`;

  choiceQuestion(main.querySelector("#guess div"), lesson.guess);
  choiceQuestion(main.querySelector("#check div"), lesson.check);
  await lesson.drawFigure(main.querySelector("#figure"));
  await enableTerms();

  const finish = main.querySelector("#finish");
  const label = () => {
    finish.textContent = finishedLessons().includes(n) ? "✓ Finished. Undo?" : "Mark as finished";
  };
  finish.addEventListener("click", () => {
    setFinished(n, !finishedLessons().includes(n));
    label();
  });
  label();
});
