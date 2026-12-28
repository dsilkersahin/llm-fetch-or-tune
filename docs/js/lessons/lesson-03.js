// Lesson 3: search. The text, and a figure that runs three real searches.
import { loadData } from "../data.js";
import { term } from "../glossary.js";
import { isFound, pageText, searchAll } from "../lib/search.js";

export const METHODS = [
  { id: "keyword", name: "Keywords" },
  { id: "meaning", name: "Meaning" },
  { id: "hybrid", name: "Hybrid" },
];

// Chosen to show each search winning and losing, including hybrid.
export const EXAMPLES = ["q14", "q06", "q21", "q01", "q03", "q49"];

export const lesson = {
  situation: `
    <p>An owner says: "My dog is limping." The receptionist asks the ${term("llm", "LLM")} what the
    owner should bring. The answer is in the clinic handbook, on the <strong>Pogo</strong> page.</p>
    <p>But that page says "sore leg". It never says "limping". Search has to find the page before
    the LLM can read it.</p>`,

  guess: {
    question: `Which search puts the Pogo page first for "A dog is limping"?`,
    options: [
      { text: "Keywords: look for the same words", why: `"Limping" is not in the handbook. "Dog" is, but on the wrong page: a story about a dog who ate a tin of biscuits.` },
      { text: "Meaning: look for similar ideas", right: true, why: `"Limping" and "sore leg" share no words, but they are close in meaning.` },
      { text: "Hybrid: mix both", why: `A good guess, but not this time. Keyword search ranks the Pogo page so low that it drags the mix down. See it below.` },
    ],
  },

  tryIt: `<p>Each list ranks the 12 handbook pages. The LLM reads only the top
    ${term("k", "k")} pages. Try every question, then move the balance.</p>`,

  whatHappened: `
    <ul>
      <li>${term("keyword-search", "Keyword search")} is best at exact names. It finds all 24
      codename questions with k at 3, but misses many everyday ones.</li>
      <li>${term("meaning-search", "Meaning search")} handles everyday words. It is weaker on
      codenames, because "Compass" means a compass, not a microchip visit.</li>
      <li>${term("hybrid", "Hybrid search")} finds the most overall. It is still worse on some
      single questions, such as the limping dog.</li>
      <li>A bigger k rescues pages just below the line. It barely helps two-step questions, which
      need two pages. Lesson 9 returns to those.</li>
    </ul>`,

  leavesOut: `
    <p>The searches are real, but small. We wrote the ${term("embedding", "embeddings")} by hand, for
    about 200 words. A real model learns them from huge amounts of text, so its scores would
    differ. Each page is one ${term("chunk", "chunk")} here, and 12 pages is tiny.</p>`,

  realLife: `
    <p>Start with hybrid search. Then collect real questions, note which page answers each one, and
    count how often that page is in the top k. <strong>Common mistake:</strong> changing the
    ${term("prompt", "prompt")} when the right page was never found.</p>`,

  check: {
    question: `Users search for error codes such as "E-4012". Meaning search keeps returning the wrong page. What do you try first?`,
    options: [
      { text: "Move the balance towards keywords", right: true, why: "An error code is an exact name. Keyword search is made for that." },
      { text: "Move the balance towards meaning", why: "A code has little everyday meaning, so this makes the problem worse." },
      { text: "Rewrite the prompt", why: "The LLM cannot use a page that search did not find." },
    ],
  },

  drawFigure,
};

export function neededPages(question, pages) {
  return [...new Set(question.evidence.map((e) => pages.findIndex((page) => page.id === e.page)))];
}

// How many questions have all their evidence pages in the top k, per kind of question.
export function countFound(questions, pages, texts, dictionary, k, balance) {
  const rows = [
    { name: "Uses the codename", total: 0, keyword: 0, meaning: 0, hybrid: 0 },
    { name: "Everyday words", total: 0, keyword: 0, meaning: 0, hybrid: 0 },
    { name: "Two steps, two pages", total: 0, keyword: 0, meaning: 0, hybrid: 0 },
  ];
  for (const q of questions) {
    const row = q.kind === "two-step" ? rows[2] : q.wording === "codename" ? rows[0] : rows[1];
    const lists = searchAll(q.question, texts, dictionary, balance);
    row.total += 1;
    for (const { id } of METHODS) row[id] += isFound(lists[id], neededPages(q, pages), k) ? 1 : 0;
  }
  const all = { name: "All questions" };
  for (const key of ["total", "keyword", "meaning", "hybrid"]) all[key] = rows.reduce((sum, r) => sum + r[key], 0);
  return [...rows, all];
}

async function drawFigure(place) {
  const [{ pages }, { questions }, dictionary] = await Promise.all(
    ["handbook", "questions", "word-vectors"].map(loadData));
  const texts = pages.map(pageText);

  place.innerHTML = `
    <div class="figure">
      <form class="controls">
        <label class="wide">Question
          <select name="question">${EXAMPLES.map((id) =>
            `<option value="${id}">${questions.find((q) => q.id === id).question}</option>`).join("")}</select></label>
        <label>k, pages the LLM reads: <output name="kText"></output>
          <input type="range" name="k" min="1" max="5" value="3"></label>
        <label>Hybrid balance: <output name="balanceText"></output>
          <input type="range" name="balance" min="0" max="1" step="0.05" value="0.5">
          <span class="ends" aria-hidden="true"><span>Keywords</span><span>Meaning</span></span></label>
      </form>
      <div class="evidence"></div>
      <div class="lists"></div>
      <p class="hidden" role="status"></p>
      <h3>All 60 questions, same settings</h3>
      <p>How often every needed page is in the top <span class="k-now"></span>.</p>
      <table class="score"></table>
    </div>`;

  const form = place.querySelector("form");
  form.addEventListener("submit", (event) => event.preventDefault());

  function update() {
    const k = Number(form.k.value);
    const balance = Number(form.balance.value);
    const question = questions.find((q) => q.id === form.question.value);
    const needed = neededPages(question, pages);
    const lists = searchAll(question.question, texts, dictionary, balance);

    const balanceText = `${Math.round(balance * 100)}% meaning`;
    form.kText.value = k;
    form.balanceText.value = balanceText;
    form.balance.setAttribute("aria-valuetext", balanceText);

    place.querySelector(".evidence").innerHTML = `<p>To answer "${question.question}" the LLM needs:</p><ul>${question.evidence.map((e) =>
      `<li><strong>${pages.find((p) => p.id === e.page).codename}</strong>: <mark>${e.sentence}</mark></li>`).join("")}</ul>`;

    place.querySelector(".lists").innerHTML = METHODS.map(({ id, name }) =>
      resultList(name, lists[id], needed, k, (hit) => reason(id, hit, lists))).join("");

    place.querySelector("[role=status]").textContent = METHODS.map(({ id, name }) =>
      `${name}: ${isFound(lists[id], needed, k) ? "found" : "missed"}.`).join(" ");

    place.querySelector(".k-now").textContent = k;
    place.querySelector(".score").innerHTML = scoreTable(countFound(questions, pages, texts, dictionary, k, balance));
  }

  // Short text under each result that explains its position.
  function reason(method, hit, lists) {
    if (method === "keyword") return `Shares: ${hit.matched.join(", ")}`;
    if (method === "meaning") return `Similarity ${hit.score.toFixed(2)}`;
    const place = (list) => {
      const position = list.findIndex((other) => other.page === hit.page);
      return position < 0 ? "none" : position + 1;
    };
    return `Keywords ${place(lists.keyword)}, meaning ${place(lists.meaning)}`;
  }

  function resultList(name, list, needed, k, why) {
    const row = (hit, position) => {
      const page = pages[hit.page];
      const isNeeded = needed.includes(hit.page);
      return `<li value="${position + 1}" class="${position < k ? "read" : "unread"}${isNeeded ? " needed" : ""}">
        <span class="position">${position + 1}</span>
        <span><strong>${page.codename}</strong> ${page.plain_name}
        <small>${why(hit)}</small>${isNeeded ? `<small class="tag">Needed page</small>` : ""}</span></li>`;
    };
    const rows = list.map(row);
    const shown = rows.slice(0, 5);
    // Always show where the needed pages ended up, even far down the list.
    list.forEach((hit, position) => {
      if (position >= 5 && needed.includes(hit.page)) shown.push(rows[position]);
    });
    const absent = needed.filter((page) => !list.some((hit) => hit.page === page))
      .map((page) => `<li class="unread needed"><span class="position">–</span><span><strong>${pages[page].codename}</strong>
        ${pages[page].plain_name}<small>Not found: no shared words</small><small class="tag">Needed page</small></span></li>`);
    shown.splice(k, 0, `<li class="cut" role="presentation">The LLM reads only what is above</li>`);
    const found = isFound(list, needed, k);
    return `<section><h3>${name} <span class="${found ? "found" : "missed"}">${found ? "✓ Found" : "✗ Missed"}</span></h3>
      <ol>${shown.join("")}${absent.join("")}</ol></section>`;
  }

  function scoreTable(rows) {
    return `<thead><tr><th scope="col">Questions</th>${METHODS.map((m) => `<th scope="col">${m.name}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) => `<tr><th scope="row">${row.name}</th>${METHODS.map(({ id }) =>
        `<td>${row[id]}/${row.total}<span class="bar"><span style="width:${(100 * row[id]) / row.total}%"></span></span></td>`).join("")}</tr>`).join("")}</tbody>`;
  }

  form.addEventListener("input", update);
  update();
}
