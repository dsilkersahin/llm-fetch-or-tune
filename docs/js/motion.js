// Slide things from their old place to their new one, so the eye can follow them.
// Items are matched by their data-key. People who ask for less motion see the change at once.
export function slide(place, change) {
  const items = () => [...place.querySelectorAll("[data-key]")];
  const before = new Map();
  for (const item of items()) {
    if (!before.has(item.dataset.key)) before.set(item.dataset.key, item.getBoundingClientRect());
  }
  change();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Read every new place first, then start moving: mixing the two is slow.
  const moves = items().map((item) => ({ item, from: before.get(item.dataset.key), to: item.getBoundingClientRect() }));
  for (const { item, from, to } of moves) {
    if (!from) continue;
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (x || y) item.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
      { duration: 900, easing: "ease-in-out" });
  }
}
