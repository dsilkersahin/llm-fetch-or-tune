// Remember finished lessons in this browser only. Nothing is sent anywhere.
const KEY = "finished-lessons";

export function finishedLessons() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return []; // Storage is blocked or damaged: the lessons still work.
  }
}

export function setFinished(number, finished) {
  const others = finishedLessons().filter((n) => n !== number);
  try {
    localStorage.setItem(KEY, JSON.stringify(finished ? [...others, number] : others));
  } catch {
    // Storage is blocked. Progress is a nice extra, so carry on.
  }
}
