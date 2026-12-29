// Tools for drawing films as SVG. Every frame is worked out from the time alone, so the pages
// and the GIFs (tools/make-gif.mjs) show exactly the same pictures.

import { player } from "./player.js";

export const C = { sky: "#11152a", card: "#1f2750", line: "#46508a", ink: "#eceefa", soft: "#aab1d0", moon: "#f0c24b", accent: "#a9b6ff", good: "#6fd79c", bad: "#ff9d96", blue: "#338ced", orange: "#e07b39", glow: "#33407f" };
const WIDE = 720;

// 0 before the start, 1 after the end, smooth in between.
export const ease = (s, start, length = 0.7) => {
  const x = Math.min(Math.max((s - start) / length, 0), 1);
  return x * x * (3 - 2 * x);
};
export const mix = (from, to, share) => from + (to - from) * share;
const safe = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;");

export const text = (x, y, words, { size = 24, fill = C.ink, weight = 400, anchor = "start", mono = false, opacity = 1 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}" opacity="${opacity}"${mono ? ` font-family="ui-monospace, Menlo, Consolas, monospace"` : ""}>${safe(words)}</text>`;
export const box = (x, y, w, h, { fill = C.card, stroke = C.line, opacity = 1, r = 14 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2" opacity="${opacity}"/>`;
export const group = (opacity, content, x = 0, y = 0) => `<g opacity="${opacity}" transform="translate(${x} ${y})">${content}</g>`;
export const arrow = (x1, y1, x2, y2, opacity = 1) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.soft}" stroke-width="3" marker-end="url(#tip)" opacity="${opacity}"/>`;

export function wrap(words, length) {
  const lines = [""];
  for (const word of words.split(" ")) {
    if (`${lines.at(-1)} ${word}`.trim().length > length) lines.push("");
    lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
  }
  return lines;
}

// One frame, as SVG. withCaption adds the text that the page prints above the picture.
// film: { scenes, lanes }. The last scene is the summary, so it gets no number.
export function frame(film, story, index, s, { withCaption = false } = {}) {
  const scene = film.scenes[index];
  const stops = film.scenes.length - 1;
  const last = index === stops;
  const rail = film.scenes.slice(0, stops).map((_, i) => {
    const x = 30 + i * 32;
    return (i ? `<line x1="${x - 23}" y1="30" x2="${x - 9}" y2="30" stroke="${i <= index ? C.moon : C.line}" stroke-width="3"/>` : "")
      + `<circle cx="${x}" cy="30" r="${i === index ? 10 : 7}" fill="${i <= index ? C.moon : C.line}"/>`;
  }).join("");
  const lane = film.lanes[scene.lane] ?? "";
  let x = 22;
  const chips = scene.chips.map((chip) => {
    const w = chip.length * 12.4 + 28;
    const html = box(x, 552, w, 36, { r: 18, stroke: C.accent }) + text(x + w / 2, 577, chip, { size: 20, mono: true, anchor: "middle", fill: C.accent });
    x += w + 12;
    return html;
  }).join("");
  const caption = withCaption ? wrap(scene.caption, 48).map((line, i) => text(22, 628 + i * 32, line, { size: 25 })).join("") : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${withCaption ? WIDE : 604}" font-family="ui-rounded, 'Nunito', 'Segoe UI', system-ui, sans-serif" aria-hidden="true">
    <defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${C.soft}"/></marker></defs>
    <rect width="${WIDE}" height="${WIDE}" fill="${C.sky}"/>${rail}
    ${text(698, 37, lane, { size: 20, weight: 700, anchor: "end", fill: C.soft })}
    ${text(20, 84, last ? scene.name : `${index + 1}. ${scene.name}`, { size: 36, weight: 700 })}
    ${scene.draw(s, story)}${chips}${caption}</svg>`;
}

// Play one scene in a place on the page. A new scene stops the one before it.
export function filmPlayer(place, film, story) {
  let running = 0;
  return (index) => {
    cancelAnimationFrame(running);
    const { seconds } = film.scenes[index];
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place.innerHTML = frame(film, story, index, seconds);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const s = Math.min(Math.max((now - start) / 1000, 0), seconds);
      place.innerHTML = frame(film, story, index, s);
      if (s < seconds) running = requestAnimationFrame(tick);
    };
    tick(start);
  };
}

// The steps for the player: one per scene, with a short pause at the end.
export const filmSteps = (film) => film.scenes.map(({ name, caption, seconds }, scene) =>
  ({ scene, seconds: seconds + 1.5, caption: `<strong>${name}.</strong> ${caption}` }));

// The film with its Back, Play and Next buttons.
export function showFilm(place, film, story) {
  place.innerHTML = `<div class="steps"></div><div class="stage film"></div>`;
  const show = filmPlayer(place.querySelector(".stage"), film, story);
  player(place.querySelector(".steps"), filmSteps(film), ({ scene }) => show(scene));
}

// A titled card with lines of text.
export const panel = (y, h, label, lines, { stroke = C.line, opacity = 1, size = 20, mono = false, fill = C.ink } = {}) =>
  group(opacity, box(70, y, 580, h, { stroke }) + text(90, y + 30, label, { size: 19, weight: 700, fill: C.accent })
    + lines.map((line, i) => text(90, y + 60 + i * 28, line, { size, mono, fill })).join(""));
