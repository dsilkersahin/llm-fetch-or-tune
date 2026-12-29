// Draws a grid of weights. Blue is above zero, orange is below, and a stronger colour is a bigger number.
export function weightGrid(X, most, name) {
  const [rows, columns] = [X.length, X[0].length];
  return `<span class="weights" role="img" aria-label="${name}: ${rows} by ${columns} weights" style="--columns:${columns}">${X.flat().map((value) => {
    const share = Math.min(Math.abs(value) / most, 1);
    return `<i title="${value.toFixed(2)}" style="background:color-mix(in srgb, var(${value < 0 ? "--other" : "--bar"}) ${Math.round(share * 100)}%, var(--track))"></i>`;
  }).join("")}</span>`;
}

export const biggest = (X) => Math.max(...X.flat().map(Math.abs));

// parts: [{ id, X, name, note, sign }]. sign is written before the grid, such as "+" or "=".
export function weightRow(parts, most) {
  return `<div class="weight-row">${parts.map(({ id, X, name, note = "", sign = "" }) =>
    `<div class="weight-part" data-part="${id}">${sign ? `<span class="sign">${sign}</span>` : ""}
      <figure>${weightGrid(X, most, name)}<figcaption><strong>${name}</strong><small>${note}</small></figcaption></figure></div>`).join("")}</div>`;
}

// Parts that are not needed yet keep their space, so the picture does not jump.
export function showParts(place, ids) {
  for (const part of place.querySelectorAll("[data-part]")) part.classList.toggle("later", !ids.includes(part.dataset.part));
}
