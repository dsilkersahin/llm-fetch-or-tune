// Made-up answers: why does an LLM make things up?
import { bar } from "../charts.js";
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { chances, followers, pickWord, seededRandom } from "../lib/nextword.js";
import { player } from "../player.js";

export const PHRASES = [
  { text: "Biscuit visits go to the", right: "Green" },
  { text: "Biscuit notes go in a", right: "yellow" },
  { text: "After a Biscuit visit, phone the owner", right: "2" },
];
const TRIES = 10;
// Text in the prompt counts ten times as much as the everyday sentences. Our choice.
const PAGE_WEIGHT = 10;

export const STEPS = [
  { temperature: 1, reads: false, tries: false, caption: `An LLM writes by guessing the next word. This small toy does the same. It has read 20 everyday sentences, but not the clinic's handbook.` },
  { temperature: 0, reads: false, tries: true, caption: `The right word is <mark>Green</mark>. The toy has never read that, so it writes the most likely word it knows. It sounds sure, and it is wrong.` },
  { temperature: 2, reads: false, tries: true, caption: `<strong>Temperature</strong> sets how much the answers vary. Turn it up, and we get different answers. They are all still wrong.` },
  { temperature: 1, reads: true, tries: true, caption: `Now the toy reads the clinic's page first. "Green" becomes the most likely word, but a few tries still go wrong.` },
  { temperature: 0, reads: true, tries: true, caption: `Turn the temperature down to 0. With the page to read, the answer is now right every time.` },
];

export const lesson = {
  question: "Why does an LLM make things up?",
  intro: `It writes what is likely. Likely is not the same as true.`,
  tryIt: `Can you get the right word by moving the temperature alone? Then let the toy read the page.`,
  remember: `Temperature cannot add a missing fact. Give the LLM the text to read.`,
  more: `
    <h3>What are these called?</h3>
    <p>A made-up answer is often called a hallucination. Everything the ${term("llm", "LLM")} reads
    before it answers is the ${term("prompt", "prompt")}.</p>
    <h3>Does temperature 0 make answers true?</h3>
    <p>No. It makes them more repeatable. If the fact is missing, you get the same mistake each time,
    and that can look like certainty.</p>
    <h3>What helps with real facts?</h3>
    <p>Put the source text in the prompt, use a low ${term("temperature", "temperature")}, and tell the
    LLM it may say "I don't know".</p>
    <h3>What is simplified here?</h3>
    <p>This toy counts words. It looks at the last two words only. A real LLM weighs the whole prompt,
    and sometimes does say that it does not know. We also decided that the clinic's page counts ten
    times as much as the other sentences.</p>
    <h3>Settings</h3>`,
  drawFilm,
  drawTry,
};

export function nextWords(phrase, temperature, generalSentences, pageSentences) {
  const sources = [{ sentences: generalSentences, weight: 1 }];
  if (pageSentences) sources.push({ sentences: pageSentences, weight: PAGE_WEIGHT });
  return chances(followers(phrase, sources), temperature);
}

// The same ten tries for everyone.
export function tenTries(options) {
  const random = seededRandom(3);
  return Array.from({ length: TRIES }, () => pickWord(options, random));
}

async function load() {
  const [{ sentences }, { pages }] = await Promise.all([loadData("general-text"), loadData("handbook")]);
  return { general: sentences, page: pages.find((p) => p.id === "biscuit").sections.flatMap((s) => s.sentences) };
}

function percent(chance) {
  return chance > 0 && chance < 0.01 ? "under 1%" : `${Math.round(chance * 100)}%`;
}

// A sentence start, a bar for each possible next word, and ten tries. Returns a function that
// shows one setting and gives back the ten words that were picked.
function board(place, { general, page }) {
  place.innerHTML = `<p class="asked"></p>
    <table class="chances"><thead><tr><th scope="col">Next word</th><th scope="col">Chance</th></tr></thead><tbody></tbody></table>
    <div class="tries"><h3>Ten tries</h3><p class="runs"></p></div>`;
  const body = place.querySelector("tbody");
  let shown = null;

  return ({ text, right }, { temperature, reads, tries = true }) => {
    // Keep the same rows for a sentence, so that its bars grow and shrink in place.
    if (shown !== text) {
      const words = [...new Set([general, page].flatMap((sentences) => nextWords(text, 1, sentences).map((o) => o.word)))];
      body.innerHTML = words.map((word) => `<tr data-word="${word}"${word === right ? ` class="needed"` : ""}>
        <th scope="row">${word}${word === right ? " <small>Right answer</small>" : ""}</th>
        <td><span class="percent"></span>${bar(0)}</td></tr>`).join("");
      place.querySelector(".asked").textContent = `"${text} ..."`;
      shown = text;
    }
    const options = nextWords(text, temperature, general, reads && page);
    for (const row of body.rows) {
      const chance = options.find((o) => o.word === row.dataset.word)?.chance ?? 0;
      row.querySelector(".percent").textContent = percent(chance);
      row.querySelector(".bar span").style.width = `${100 * chance}%`;
    }
    const picked = tenTries(options);
    place.querySelector(".tries").classList.toggle("waiting", !tries);
    place.querySelector(".runs").innerHTML = picked.map((word) =>
      word === right ? `<mark>${word}</mark>` : `<span>${word}</span>`).join(" ");
    return picked;
  };
}

async function drawFilm(place) {
  const data = await load();
  place.innerHTML = `<div class="steps"></div><div class="stage"></div>`;
  const show = board(place.querySelector(".stage"), data);
  player(place.querySelector(".steps"), STEPS, (step) => show(PHRASES[0], step));
}

async function drawTry(place) {
  const data = await load();
  place.innerHTML = `
    <form class="controls">
      <label class="wide">Start of the sentence
        <select name="phrase">${PHRASES.map((p, i) => `<option value="${i}">${p.text} ...</option>`).join("")}</select></label>
      <label>Temperature: <output name="temperatureText"></output>
        <input type="range" name="temperature" min="0" max="2" step="0.1" value="0">
        <span class="ends" aria-hidden="true"><span>Repeatable</span><span>Varied</span></span></label>
      <label class="tick"><input type="checkbox" name="reads"> Let it read the clinic's page</label>
    </form>
    <p class="result" role="status"></p>
    <div class="stage"></div>`;
  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());
  const show = board(place.querySelector(".stage"), data);

  function update() {
    const phrase = PHRASES[form.phrase.value];
    const temperature = Number(form.temperature.value);
    const picked = show(phrase, { temperature, reads: form.reads.checked });
    const correct = picked.filter((word) => word === phrase.right).length;
    form.temperatureText.value = temperature.toFixed(1);
    place.querySelector(".result").innerHTML = `<strong class="${correct ? "found" : "missed"}">${correct ? "✓" : "✗"}
      Right in ${correct} of ${TRIES} tries.</strong> Different answers: ${new Set(picked).size}.`;
  }
  form.addEventListener("input", update);
  update();
}
