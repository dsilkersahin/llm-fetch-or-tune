// Glossary terms inside lesson text. Click one to read its meaning.
import { loadData } from "./data.js";

export function term(id, text) {
  return `<button type="button" class="term" data-term="${id}">${text}</button>`;
}

export async function enableTerms() {
  const glossary = await loadData("glossary");
  const box = document.createElement("aside");
  box.className = "term-box";
  box.popover = "auto"; // The browser closes it on Escape or a click elsewhere.
  box.setAttribute("aria-label", "Meaning");
  document.body.append(box);

  document.addEventListener("click", (event) => {
    const button = event.target.closest(".term");
    if (!button) return;
    const { name, text } = glossary[button.dataset.term];
    box.innerHTML = `<div role="status"><strong>${name}</strong><p>${text}</p></div>
      <button type="button" class="quiet">Close</button>`;
    box.querySelector("button").onclick = () => box.hidePopover();
    box.showPopover({ source: button });
  });
}
