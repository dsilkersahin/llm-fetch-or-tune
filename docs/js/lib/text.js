// Turn text into words. Both searches use this, so they compare the same words.

// Very common words say little about the topic, so search skips them.
const SKIP = new Set(
  ("a an the and or but if is are was were be been being am do does did has have had " +
   "i we you it its they them their our us my he she his her this that these those " +
   "to of in on at for from with by as so not no than too very " +
   "what which who when where why how will would can could should there here").split(" "));

export function words(text) {
  const found = text.toLowerCase().replaceAll("\u2019", "'").match(/[a-z0-9]+(?:[-'][a-z0-9]+)*/g) ?? [];
  return found.map((word) => word.replace(/'s$/, "")).filter((word) => !SKIP.has(word));
}
