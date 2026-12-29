import { loadData, showPage } from "./data.js";
import { settingsTable } from "./settings-table.js";

showPage(async (main) => {
  const { groups, sources, settings } = await loadData("settings");
  main.innerHTML = `
    <h1>Settings guide</h1>
    <p class="lead">What each setting does, and how to tell when it is wrong. "First try" is a
    place to start, not a rule. Change one setting at a time and test on your own questions.</p>
    ${groups.map((group) => `<section><h2>${group.name}</h2>
      ${settingsTable(settings.filter((s) => s.group === group.id), sources, { showLesson: true })}
    </section>`).join("")}`;
  // The rows did not exist when the browser looked for the #name in the address, so look again.
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
});
