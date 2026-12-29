// The two charts on the "Learning or memorising" page. Blue is for training examples, orange for new dots.
import { predict } from "./lib/train.js";

const [W, H] = [400, 270];
const BOX = { left: 40, right: 26, top: 34, bottom: 40 };
const inner = { w: W - BOX.left - BOX.right, h: H - BOX.top - BOX.bottom };
let charts = 0;

function chart(place, { title, bottom, xTicks, yTicks, x, y }) {
  const clip = `plot-${charts += 1}`;
  place.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${title}">
    <clipPath id="${clip}"><rect x="${BOX.left}" y="${BOX.top - 6}" width="${inner.w + 6}" height="${inner.h + 6}"/></clipPath>
    <text x="0" y="16" class="title">${title}</text>
    ${yTicks.map(([value, label]) => `<line x1="${BOX.left}" x2="${W - BOX.right}" y1="${y(value)}" y2="${y(value)}" class="rule"/>
      <text x="${BOX.left - 8}" y="${y(value) + 5}" text-anchor="end">${label}</text>`).join("")}
    ${xTicks.map(([value, label]) => `<text x="${x(value)}" y="${H - 20}" text-anchor="middle">${label}</text>`).join("")}
    <text x="${W - BOX.right}" y="${H - 3}" text-anchor="end">${bottom}</text>
    <g clip-path="url(#${clip})" class="marks"></g><g class="hover"></g></svg>`;
  return place.querySelector(".marks");
}

const path = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

// The dots and the line that the model has learned.
export function fitChart(place, { examples, fresh }) {
  const x = (value) => BOX.left + ((value + 1) / 2) * inner.w;
  const y = (value) => BOX.top + ((1.8 - value) / 3.6) * inner.h;
  const pets = (value) => (value - 10) / 6; // 0 on our scale stands for 10 pets.
  const hour = (value) => (value - 13) / 5; // The day runs from 8:00 to 18:00.
  const marks = chart(place, {
    title: "Pets in the clinic", bottom: "Time of day", x, y,
    xTicks: [8, 13, 18].map((h) => [hour(h), `${h}:00`]), yTicks: [0, 5, 10, 15, 20].map((n) => [pets(n), n]),
  });
  const dots = (points, css) => points.map(([px, py]) => `<circle cx="${x(px)}" cy="${y(py)}" r="5" class="${css}">
    <title>${css === "training" ? "Training example" : "New dot"}: ${Math.round(10 + 6 * py)} pets</title></circle>`).join("");
  marks.innerHTML = `<path class="model"/>${dots(fresh, "fresh")}${dots(examples, "training")}`;
  const line = marks.querySelector(".model");
  return (model) => {
    const limit = (value) => Math.max(-9, Math.min(9, value));
    line.setAttribute("d", path(Array.from({ length: 121 }, (_, i) => -1 + i / 60).map((v) => [x(v), y(limit(predict(model, v)))])));
  };
}

// Both errors after each epoch. Epochs are spread so that the early ones get more room.
export function lossChart(place) {
  const TOP = 0.8;
  const x = (epoch) => BOX.left + (Math.log10(epoch + 1) / 3) * inner.w;
  const y = (value) => BOX.top + (1 - Math.min(value, TOP * 2) / TOP) * inner.h;
  const marks = chart(place, {
    title: "Error (loss)", bottom: "Epochs", x, y,
    xTicks: [0, 10, 100, 1000].map((e) => [e, e.toLocaleString("en")]), yTicks: [0, 0.2, 0.4, 0.6, 0.8].map((n) => [n, n]),
  });
  const svg = place.querySelector("svg");
  const hover = place.querySelector(".hover");
  let shown = [];

  svg.addEventListener("pointermove", (event) => {
    const { left, width } = svg.getBoundingClientRect();
    const at = ((event.clientX - left) / width) * W;
    const epoch = Math.round(10 ** (((at - BOX.left) / inner.w) * 3) - 1);
    const point = shown[Math.max(0, Math.min(epoch, shown.length - 1))];
    const tipX = Math.min(Math.max(x(point.pass) - 75, BOX.left), W - 154);
    const short = (value) => (value > 99 ? "over 99" : value.toFixed(2));
    hover.innerHTML = `<line x1="${x(point.pass)}" x2="${x(point.pass)}" y1="${BOX.top}" y2="${BOX.top + inner.h}" class="cross"/>
      <rect x="${tipX}" y="${BOX.top}" width="150" height="66" rx="6" class="tip"/>
      <text x="${tipX + 10}" y="${BOX.top + 19}">Epoch ${point.pass.toLocaleString("en")}</text>
      <text x="${tipX + 10}" y="${BOX.top + 38}">Examples: ${short(point.training)}</text>
      <text x="${tipX + 10}" y="${BOX.top + 57}">New dots: ${short(point.fresh)}</text>`;
  });
  svg.addEventListener("pointerleave", () => { hover.innerHTML = ""; });

  return (history, epoch) => {
    shown = history.slice(0, epoch + 1);
    const best = shown.reduce((a, b) => (b.fresh < a.fresh ? b : a));
    const line = (key) => path(shown.map((h) => [x(h.pass), y(h[key])]));
    const end = (key) => `<circle cx="${x(shown.at(-1).pass)}" cy="${y(shown.at(-1)[key])}" r="5" class="${key}"/>`;
    const turned = shown.at(-1).fresh > best.fresh * 1.2 && best.pass > 0;
    marks.innerHTML = `<path d="${line("training")}" class="line training"/><path d="${line("fresh")}" class="line fresh"/>
      ${end("training")}${end("fresh")}
      ${turned ? `<text x="${x(best.pass)}" y="${y(best.fresh) - 28}" text-anchor="middle" class="note">Stop here</text>
        <line x1="${x(best.pass)}" x2="${x(best.pass)}" y1="${y(best.fresh) - 22}" y2="${y(best.fresh) - 7}" class="cross"/>` : ""}
      ${shown.at(-1).fresh > TOP ? `<text x="${x(30)}" y="${y(TOP / 2)}" text-anchor="middle" class="note">↑ Off the chart: ${shown.at(-1).fresh > 99 ? "over 99" : shown.at(-1).fresh.toFixed(1)}</text>` : ""}`;
  };
}
