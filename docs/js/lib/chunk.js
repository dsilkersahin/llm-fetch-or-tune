// Cut a page into chunks of a fixed number of words, and check which sentences survive whole.

// One list of words. Each word remembers its sentence, so we can see which sentences were cut.
// The first word of a section also carries the heading, which is shown but not counted.
export function sectionWords(section) {
  const words = section.sentences.flatMap((sentence) =>
    sentence.split(" ").map((word) => ({ word, sentence })));
  words[0].heading = section.heading;
  return words;
}

function cutEvery(words, size, overlap) {
  const chunks = [];
  for (let start = 0; ; start += size - overlap) {
    const repeated = start === 0 ? 0 : overlap;
    chunks.push({ words: words.slice(start, start + size), repeated });
    if (start + size >= words.length) return chunks;
  }
}

// overlapShare: 0.2 means each chunk repeats the last 20% of the one before it.
export function chunkPage(page, { size, overlapShare, atHeadings }) {
  const overlap = Math.round(size * overlapShare);
  const sections = page.sections.map(sectionWords);
  sections.flat().forEach((item, place) => { item.place = place; }); // Its place on the page.
  return (atHeadings ? sections : [sections.flat()]).flatMap((words) => cutEvery(words, size, overlap));
}

export function chunkText(chunk) {
  return chunk.words.map((w) => w.word).join(" ");
}

export function isWhole(sentence, chunks) {
  return chunks.some((chunk) => chunkText(chunk).includes(sentence));
}
