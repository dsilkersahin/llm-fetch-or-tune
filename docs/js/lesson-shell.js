// Build a topic page: one question, one moving picture, one thing to try, one thing to remember.
import { loadData, showPage } from "./data.js";
import { enableTerms } from "./glossary.js";
import { LESSONS, isReady } from "./lessons/index.js";
import { finishedLessons, setFinished } from "./progress.js";
import { settingsTable } from "./settings-table.js";

showPage(async (main) => {
  const n = Number(new URLSearchParams(location.search).get("n"));
  if (!isReady(n)) {
    main.innerHTML = `<h1>This page is not ready yet</h1><p><a href="index.html">See all topics</a></p>`;
    return;
  }
  const info = LESSONS.find((l) => l.n === n);
  const [{ lesson }, { settings, sources }] = await Promise.all([
    import(`./lessons/lesson-${String(n).padStart(2, "0")}.js`), loadData("settings")]);
  const rows = settings.filter((s) => s.lesson === n);
  const next = LESSONS.slice(LESSONS.indexOf(info) + 1).find((l) => l.ready);
  document.title = `${info.title} · Look it up, or learn it?`;

  const settingsPart = rows.length ? settingsTable(rows, sources) : "";
  main.innerHTML = `
    <p class="crumb">${info.category} · ${info.title}</p>
    <h1>${lesson.question}</h1>
    <p class="lead">${lesson.intro}</p>
    <section class="figure" id="film" aria-label="Moving picture"></section>
    <section><h2>Try it</h2><p>${lesson.tryIt}</p><div class="figure" id="try"></div></section>
    <section class="remember"><h2>Remember</h2><p>${lesson.remember}</p></section>
    <details id="more"><summary>Learn more</summary>${lesson.more}${settingsPart}</details>
    <div class="finish"><button type="button" class="button" id="finish"></button>
      ${next ? `<a href="lesson.html?n=${next.n}">Next: ${next.title}</a>` : ""}
      <a href="index.html">All topics</a></div>`;

  await lesson.drawFilm(main.querySelector("#film"));
  await lesson.drawTry(main.querySelector("#try"));
  await lesson.drawMore?.(main.querySelector("#more"));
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
