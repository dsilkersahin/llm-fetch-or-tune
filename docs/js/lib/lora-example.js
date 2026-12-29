// The tiny model used on the LoRA and Merging pages: 12 by 12 weights, and a change we want to teach it.
import { bellCurve, grid, multiply } from "./train.js";

export const SIZE = 12;
// The change is built from 3 simple patterns, so an add-on needs r = 3 to copy it.
const PATTERNS = 3;

export function tinyModel() {
  const next = bellCurve(3);
  const base = grid(SIZE, SIZE, () => next() * 0.5);
  const change = multiply(grid(SIZE, PATTERNS, () => next() * 0.45), grid(PATTERNS, SIZE, () => next() * 0.45));
  return { base, change };
}
