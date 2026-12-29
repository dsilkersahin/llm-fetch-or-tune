// Learning or memorising: did the model learn, or just memorise?
import { lossChart, fitChart } from "../curve-charts.js";
import { term } from "../glossary.js";
import { bellCurve, trainCurve } from "../lib/train.js";
import { player } from "../player.js";

export const RATES = [0.01, 0.1, 0.5, 1.5];
export const EPOCHS = [0, 1, 3, 10, 30, 100, 300, 1000];
const MOST = EPOCHS.at(-1);

export const STEPS = [
  { rate: 0.1, epoch: 0, caption: `The blue dots are <strong>training examples</strong>: how busy a clinic is during the day. The line is the model's guess. Before training, it is flat.` },
  { rate: 0.1, epoch: 10, caption: `One pass over the examples is an <strong>epoch</strong>. After 10, the line has the right shape. It also fits the orange dots, which the model never saw.` },
  { rate: 0.1, epoch: 1000, caption: `After 1,000 epochs, the line touches every blue dot. But it misses more of the orange ones. It memorised the examples.` },
  { rate: 0.1, epoch: 1000, caption: `Look at the error. For the examples it keeps falling. For <strong>new</strong> dots it falls and then rises. The best place to stop is the lowest orange point.` },
  { rate: 1.5, epoch: 3, caption: `The <strong>learning rate</strong> is the size of each step. Too high, and every step jumps too far. The error grows instead of falling.` },
];

export const lesson = {
  question: "Did it learn, or just memorise?",
  intro: `A model can be perfect on its examples and still be bad at new questions.`,
  tryIt: `Get the error on new dots as low as you can. Then see how it goes wrong.`,
  remember: `Judge a model on questions it has never seen.`,
  more: `
    <h3>What are these called?</h3>
    <p>Memorising is called ${term("overfitting", "overfitting")}, and stopping too soon is underfitting. The two
    errors are the training loss and the validation loss. Stopping when the validation loss rises is early
    stopping.</p>
    <h3>The numbers behind the chart</h3>
    <div id="scores"></div>
    <h3>What else helps against memorising?</h3>
    <p>More examples, and more varied ones: several wordings for each fact. ${term("dropout", "Dropout")} can
    help too. For an LLM, 1 to 3 epochs is a common start, far fewer than in this small model.</p>
    <h3>Can fine-tuning teach facts?</h3>
    <p>It can, but it is hard to do well. If a fact appears in one wording only, the model may repeat that wording and
    still fail on a new question. For facts that change, looking them up is usually easier.</p>
    <h3>What is simplified here?</h3>
    <p>This is not an LLM. It is a curve with 12 weights and 10 examples that we made up. But it really
    trains in your browser, with the same basic method: gradient descent.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
  drawMore,
};

// The same daily pattern, seen on two different days. x runs from -1 to 1 and y is around 0.
export function clinicDays() {
  const next = bellCurve(5);
  const day = (offset) => Array.from({ length: 10 }, (_, i) => {
    const x = -1 + (2 * (i + offset)) / 10;
    return [x, Math.sin(3 * x) + 0.35 * next()];
  });
  return { examples: day(0.5), fresh: day(0.25) };
}

const runs = new Map();
export function train(rate) {
  const { examples, fresh } = clinicDays();
  // A learning rate that is too high soon gives numbers too big to draw, so stop early.
  if (!runs.has(rate)) runs.set(rate, trainCurve(examples, fresh, { rate, passes: rate > 1 ? 100 : MOST }).history);
  return runs.get(rate);
}

export const LOWEST = () => Math.min(...RATES.flatMap((rate) => train(rate).map((h) => h.fresh)));

export function verdict(rate, epoch) {
  const history = train(rate);
  const now = history[Math.min(epoch, history.length - 1)];
  const best = history.reduce((a, b) => (b.fresh < a.fresh ? b : a));
  if (now.fresh > history[0].fresh * 1.5) return "unstable";
  if (now.fresh <= LOWEST() * 1.1) return "good";
  return epoch < best.pass ? "early" : "memorised";
}

function charts(place) {
  const { examples, fresh } = clinicDays();
  place.innerHTML = `<div class="charts"><div></div><div></div></div>
    <p class="key"><span class="dot training">Training examples</span> <span class="dot fresh">New dots</span></p>`;
  const [left, right] = place.querySelectorAll(".charts > div");
  const fit = fitChart(left, { examples, fresh });
  const loss = lossChart(right);
  return (rate, epoch) => {
    const history = train(rate);
    const now = history[Math.min(epoch, history.length - 1)];
    fit(now.model);
    loss(history, now.pass);
  };
}

async function drawFilm(place) {
  place.innerHTML = `<div class="steps"></div><div class="stage"></div>`;
  const show = charts(place.querySelector(".stage"));
  let running = 0;
  let last = { rate: null, epoch: 0 };

  player(place.querySelector(".steps"), STEPS, ({ rate, epoch }) => {
    cancelAnimationFrame(running);
    const from = last.rate === rate ? last.epoch : 0;
    last = { rate, epoch };
    if (from === epoch || matchMedia("(prefers-reduced-motion: reduce)").matches) return show(rate, epoch);
    // Run through the epochs, slowly at first, because most of the change comes early.
    const start = performance.now();
    const tick = (time) => {
      const share = Math.min(Math.max((time - start) / 2500, 0), 1);
      show(rate, Math.round((from + 1) * ((epoch + 1) / (from + 1)) ** share - 1));
      if (share < 1) running = requestAnimationFrame(tick);
    };
    tick(start);
  });
}

const VERDICTS = {
  good: [true, "This is about as good as it gets."],
  early: [false, "It has not learned enough yet."],
  memorised: [false, "It is memorising the examples."],
  unstable: [false, "The steps are too big, and the error explodes."],
};
const short = (value) => (value > 99 ? "over 99" : value.toFixed(2));

async function drawTry(place) {
  place.innerHTML = `
    <form class="controls">
      <label>Learning rate: <output name="rateText"></output>
        <input type="range" name="rate" min="0" max="${RATES.length - 1}" value="0"></label>
      <label>Epochs: <output name="epochText"></output>
        <input type="range" name="epoch" min="0" max="${EPOCHS.length - 1}" value="2"></label>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());
  const show = charts(place.querySelector(".stage"));

  function update() {
    const rate = RATES[form.rate.value];
    const epoch = EPOCHS[form.epoch.value];
    const history = train(rate);
    const now = history[Math.min(epoch, history.length - 1)];
    const [good, words] = VERDICTS[verdict(rate, epoch)];
    form.rateText.value = rate;
    form.epochText.value = epoch.toLocaleString("en");
    form.rate.setAttribute("aria-valuetext", rate);
    form.epoch.setAttribute("aria-valuetext", epoch);
    place.querySelector(".result").innerHTML = `<strong class="${good ? "found" : "missed"}">${good ? "✓" : "✗"} ${words}</strong>
      Error on examples: ${short(now.training)}. On new dots: ${short(now.fresh)}.`;
    show(rate, epoch);
  }
  form.addEventListener("input", update);
  update();
}

async function drawMore(place) {
  const history = train(0.1);
  place.querySelector("#scores").innerHTML = `<table class="score plain">
    <thead><tr><th scope="col">Epochs, at learning rate 0.1</th><th scope="col">Training loss</th><th scope="col">Validation loss</th></tr></thead>
    <tbody>${EPOCHS.map((epoch) => `<tr><th scope="row">${epoch.toLocaleString("en")}</th>
      <td>${history[epoch].training.toFixed(2)}</td><td>${history[epoch].fresh.toFixed(2)}</td></tr>`).join("")}</tbody></table>`;
}
