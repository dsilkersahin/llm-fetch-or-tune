// The 12 handbook pages as cards that move to their place in the search results.
import { neededPages, searchAll } from "./lib/search.js";
import { slide } from "./motion.js";

// Returns a function that shows one search and gives back the position of the right page.
export function board(place, { pages, questions, texts }, balance = 0.5) {
  place.innerHTML = `<p class="asked"></p><ol class="board">${pages.map((page) =>
    `<li data-key="${page.id}"><span class="position"></span><strong>${page.codename}</strong><span>${page.plain_name}</span></li>`).join("")}</ol>`;
  const list = place.querySelector("ol");
  const cards = [...list.children];

  return (id, method, dictionary) => {
    const question = questions.find((q) => q.id === id);
    const [needed] = neededPages(question, pages);
    const found = method ? searchAll(question.question, texts, dictionary, balance)[method].map((hit) => hit.page) : [];
    const order = [...found, ...pages.keys()].filter((page, i, all) => all.indexOf(page) === i);

    place.querySelector(".asked").textContent = `"${question.question}"`;
    slide(list, () => {
      order.forEach((page) => {
        const card = cards[page];
        const position = found.indexOf(page) + 1;
        card.querySelector(".position").textContent = position || "–";
        card.classList.toggle("needed", page === needed);
        card.classList.toggle("first", position === 1);
        list.append(card);
      });
      list.classList.toggle("unsorted", !method);
    });
    return found.indexOf(needed) + 1;
  };
}
