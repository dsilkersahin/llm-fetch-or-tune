import { loadData, showPage } from "./data.js";

showPage(async (main) => {
  const glossary = await loadData("glossary");
  const entries = Object.entries(glossary).sort((a, b) => a[1].name.localeCompare(b[1].name));
  main.innerHTML = `
    <h1>Glossary</h1>
    <p class="lead">Every technical word in the lessons, in plain English.</p>
    <dl class="glossary">${entries.map(([id, { name, text }]) =>
      `<div id="${id}"><dt>${name}</dt><dd>${text}</dd></div>`).join("")}</dl>`;
});
