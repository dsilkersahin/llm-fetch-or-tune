// One table design, used by the lessons and by the Settings guide.
// The role attributes keep it a table for screen readers when CSS stacks it on phones.
import { LESSONS, isReady } from "./lessons/index.js";

export function settingsTable(rows, sources, { showLesson = false } = {}) {
  const heads = ["Setting", "Turn it up", "Turn it down", "Sign it is wrong", "First try"];
  const cell = (label, content) => `<td role="cell"><span class="cell-label">${label}</span><span>${content}</span></td>`;
  return `<table class="settings" role="table">
    <thead role="rowgroup"><tr role="row">${heads.map((h) => `<th role="columnheader" scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody role="rowgroup">${rows.map((row) => {
      const source = sources[row.source];
      const { title } = LESSONS.find((l) => l.n === row.lesson);
      const lesson = isReady(row.lesson) ? `<a href="lesson.html?n=${row.lesson}">${title}</a>` : title;
      return `<tr role="row" id="${row.id}">
        <th role="rowheader" scope="row">${row.name}${showLesson ? `<small>${lesson}</small>` : ""}</th>
        ${cell(heads[1], row.up)}${cell(heads[2], row.down)}${cell(heads[3], row.wrong)}
        ${cell(heads[4], `<strong>${row.first}</strong><small>${source
          ? `<a href="${source.url}">${source.name}</a>` : "Our own choice for a small handbook"}</small>`)}
      </tr>`;
    }).join("")}</tbody></table>`;
}
