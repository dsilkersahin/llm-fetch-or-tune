// Shows what an agent did, one card per turn. This record is called a trace.
export function traceCards(question, { searches, answered }, answer) {
  const thought = ({ found }, i) => {
    if (i === searches.length - 1) {
      if (answered) return "I have everything I need.";
      return found ? "I have only one of the facts, but I have to stop." : "Not there, and I have to stop.";
    }
    return found ? "That is only half of it. I need one more fact." : "Not there. I will search again.";
  };
  return [
    `<strong>Question</strong><p>${question}</p>`,
    ...searches.map((turn, i) => `<strong>Search ${i + 1}</strong>
      <p><code>search("${turn.query}")</code></p>
      <ul>${turn.hits.map((hit) => `<li>${hit.title}${turn.found && hit.text.includes(turn.goal)
        ? `<br><mark>${turn.goal}</mark>` : ""}</li>`).join("")}</ul>
      <p class="thought">${thought(turn, i)}</p>
      <small>Words read so far: ${turn.wordsRead}</small>`),
    `<strong>Answer</strong><p class="${answered ? "found" : "missed"}">${answered ? `✓ ${answer}` : "✗ I could not find this in the handbook."}</p>`,
  ];
}

// All cards take up their space from the start, so nothing jumps when one appears.
export function traceList(cards) {
  return `<ol class="trace">${cards.map((card) => `<li>${card}</li>`).join("")}</ol>`;
}

export function showCards(place, count) {
  [...place.querySelector(".trace").children].forEach((card, i) => card.classList.toggle("later", i >= count));
}
