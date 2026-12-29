// Small models that really train, here in the browser. All of them use gradient descent:
// look at the error, move every number a little in the direction that makes it smaller, repeat.
import { seededRandom } from "./nextword.js";
import { words } from "./text.js";

// Random numbers around 0, the same ones every time.
export function bellCurve(seed) {
  const random = seededRandom(seed);
  return () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

export const grid = (rows, columns, fill) =>
  Array.from({ length: rows }, (_, i) => Array.from({ length: columns }, (_, j) => fill(i, j)));
export const multiply = (B, A) => grid(B.length, A[0].length, (i, j) => A.reduce((sum, row, n) => sum + B[i][n] * row[j], 0));
export const add = (X, Y, scale = 1) => X.map((row, i) => row.map((value, j) => value + scale * Y[i][j]));
const size = (X) => Math.sqrt(X.flat().reduce((sum, value) => sum + value * value, 0));
// How far X is from Y, as a share of Y. 0 means equal.
export const distance = (X, Y) => size(add(X, Y, -1)) / size(Y);

// LoRA: learn a change as B times A. A starts random and B starts at zero, so nothing changes at first.
export function trainAddOn(change, r, { steps = 400, rate = 0.1 } = {}) {
  const n = change.length;
  const random = bellCurve(7);
  let A = grid(r, n, () => 0.3 * random());
  let B = grid(n, r, () => 0);
  for (let step = 0; step < steps; step += 1) {
    const wrong = add(multiply(B, A), change, -1);
    const moveB = grid(n, r, (i, k) => A[k].reduce((sum, a, j) => sum + wrong[i][j] * a, 0));
    const moveA = grid(r, n, (k, j) => B.reduce((sum, row, i) => sum + row[k] * wrong[i][j], 0));
    B = add(B, moveB, -rate);
    A = add(A, moveA, -rate);
  }
  return { A, B };
}

// Store each row with only 2^bits different values, spread evenly between its smallest and largest.
export function roundTo(X, bits) {
  return X.map((row) => {
    const [low, high] = [Math.min(...row), Math.max(...row)];
    const step = (high - low) / (2 ** bits - 1);
    return row.map((value) => low + Math.round((value - low) / step) * step);
  });
}

// Fit a flexible curve through points. The history holds the model and both errors after each pass.
const BENDS = 12;
const bends = (x) => Array.from({ length: BENDS }, (_, j) => Math.cos(j * Math.acos(Math.max(-1, Math.min(1, x)))));
export const predict = (model, x) => bends(x).reduce((sum, value, j) => sum + value * model[j], 0);
export const averageError = (model, points) =>
  points.reduce((sum, [x, y]) => sum + (predict(model, x) - y) ** 2, 0) / points.length;

export function trainCurve(points, newPoints, { rate, passes }) {
  let model = new Array(BENDS).fill(0);
  const inputs = points.map(([x]) => bends(x));
  const history = [];
  for (let pass = 0; ; pass += 1) {
    history.push({ pass, model, training: averageError(model, points), fresh: averageError(model, newPoints) });
    if (pass === passes) return { history };
    const move = new Array(BENDS).fill(0);
    points.forEach(([, y], i) => {
      const wrong = inputs[i].reduce((sum, value, j) => sum + value * model[j], 0) - y;
      inputs[i].forEach((value, j) => { move[j] += (2 * wrong * value) / points.length; });
    });
    model = model.map((value, j) => value - rate * move[j]);
  }
}

// Fine-tune an embedding model: pull each question towards its page and away from the others.
// pairs: [{ question, page }]. Only words that the dictionary already knows are changed.
export function tuneVectors(dictionary, texts, pairs, { passes, rate = 1, sharpness = 10 }) {
  const { concepts } = dictionary;
  const vectors = new Map(Object.entries(dictionary.words).map(([word, amounts]) => [word, concepts.map((c) => amounts[c] ?? 0)]));
  const known = (text) => words(text).filter((word) => vectors.has(word));
  const pages = texts.map(known);
  const asked = pairs.map((pair) => ({ words: known(pair.question), page: pair.page }));

  const unit = (list) => {
    const sum = concepts.map((_, c) => list.reduce((total, word) => total + vectors.get(word)[c], 0));
    const length = Math.hypot(...sum) || 1;
    return { direction: sum.map((v) => v / length), length };
  };
  for (let pass = 0; pass < passes; pass += 1) {
    const moves = new Map();
    const move = (list, amounts) => {
      for (const word of list) {
        const total = moves.get(word) ?? new Array(concepts.length).fill(0);
        amounts.forEach((amount, c) => { total[c] += amount; });
        moves.set(word, total);
      }
    };
    const stored = pages.map(unit);
    for (const { words: list, page } of asked) {
      const q = unit(list);
      const scores = stored.map((p) => p.direction.reduce((sum, v, c) => sum + v * q.direction[c], 0));
      const raw = scores.map((s) => Math.exp(sharpness * s));
      const all = raw.reduce((sum, v) => sum + v, 0);
      stored.forEach((p, i) => {
        // Positive for the right page, negative for the others.
        const pull = ((i === page ? 1 : 0) - raw[i] / all) * (rate / asked.length);
        move(list, p.direction.map((v, c) => (pull * (v - scores[i] * q.direction[c])) / q.length));
        move(pages[i], q.direction.map((v, c) => (pull * (v - scores[i] * p.direction[c])) / p.length));
      });
    }
    for (const [word, amounts] of moves) vectors.set(word, vectors.get(word).map((v, c) => v + amounts[c]));
  }
  return { ...dictionary, words: Object.fromEntries([...vectors].map(([word, vector]) =>
    [word, Object.fromEntries(vector.map((v, c) => [concepts[c], v]).filter(([, v]) => v))])) };
}
