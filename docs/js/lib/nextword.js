// A next-word toy: count which word follows the last two words, then turn counts into chances.

const split = (text) => text.replace(/[.,:!?]/g, "").split(/\s+/).filter(Boolean);

// sources: [{ sentences, weight }]. A weight of 10 counts each sentence ten times.
export function followers(prompt, sources) {
  const [first, second] = split(prompt.toLowerCase()).slice(-2);
  const counts = new Map();
  for (const { sentences, weight } of sources) {
    for (const sentence of sentences) {
      const original = split(sentence);
      const lower = original.map((word) => word.toLowerCase());
      for (let i = 0; i + 2 < lower.length; i += 1) {
        if (lower[i] !== first || lower[i + 1] !== second) continue;
        counts.set(original[i + 2], (counts.get(original[i + 2]) ?? 0) + weight);
      }
    }
  }
  return [...counts].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
}

// Temperature 0 always takes the top word. 1 uses the counts as they are. Higher evens them out.
export function chances(counted, temperature) {
  if (temperature === 0) return counted.map((item, i) => ({ ...item, chance: i === 0 ? 1 : 0 }));
  const top = Math.max(...counted.map((item) => item.count));
  const raw = counted.map((item) => (item.count / top) ** (1 / temperature));
  const total = raw.reduce((sum, value) => sum + value, 0);
  return counted.map((item, i) => ({ ...item, chance: raw[i] / total }));
}

// A small random number generator with a fixed start, so everyone sees the same runs.
export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWord(options, random) {
  let left = random();
  for (const { word, chance } of options) {
    left -= chance;
    if (left < 0) return word;
  }
  return options[0].word;
}
