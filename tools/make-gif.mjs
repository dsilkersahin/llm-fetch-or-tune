// Make the GIFs in docs/media from the films on the site.
// The site does not need this. Run it again only when the film or the data changes:
//   npm install --no-save playwright-core
//   CHROME=/path/to/chrome FFMPEG=/path/to/ffmpeg node tools/make-gif.mjs rag-end-to-end
// Names: rag-end-to-end, agentic-rag, fine-tuning-end-to-end. WORKERS sets how many pages draw at once.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AGENT_FILM, agentStory } from "../docs/js/agent-film.js";
import { frame } from "../docs/js/film-kit.js";
import { RAG_FILM, filmStory } from "../docs/js/pipeline-film.js";
import { TUNING_FILM, tuningStory } from "../docs/js/tuning-film.js";

const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright-core");
const FPS = 12.5; // GIF times are whole hundredths of a second: this is exactly 8.
const WORKERS = Number(process.env.WORKERS ?? 4);
const load = (name) => JSON.parse(readFileSync(new URL(`../docs/data/${name}.json`, import.meta.url), "utf8"));
const data = { pages: load("handbook").pages, questions: load("questions").questions, dictionary: load("word-vectors") };
const [name] = process.argv.slice(2);
const [film, story] = {
  "rag-end-to-end": () => [RAG_FILM, filmStory(data)],
  "agentic-rag": () => [AGENT_FILM, agentStory(data)],
  "fine-tuning-end-to-end": () => [TUNING_FILM, tuningStory({ ...data, models: load("models").models, run: load("training-run") })],
}[name]();
const frames = film.scenes.flatMap((scene, i) =>
  Array.from({ length: Math.round(scene.seconds * FPS) }, (_, n) => frame(film, story, i, n / FPS, { withCaption: true })));

const folder = mkdtempSync(join(tmpdir(), "rag-gif-"));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
await Promise.all(Array.from({ length: WORKERS }, async (_, worker) => {
  const page = await browser.newPage({ viewport: { width: 720, height: 720 } });
  await page.setContent(`<body style="margin:0"></body>`);
  for (let n = worker; n < frames.length; n += WORKERS) {
    await page.evaluate((svg) => { document.body.innerHTML = svg; }, frames[n]);
    writeFileSync(join(folder, `${String(n).padStart(4, "0")}.png`), await page.screenshot());
  }
}));
await browser.close();

const out = new URL(`../docs/media/${name}.gif`, import.meta.url).pathname;
const ffmpeg = spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(folder, "%04d.png"),
  "-vf", "split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", out], { stdio: "inherit" });
const [code] = await once(ffmpeg, "close");
rmSync(folder, { recursive: true });
if (code) throw new Error(`ffmpeg stopped with code ${code}`);
console.log(`${name}: ${frames.length} frames, ${readFileSync(out).length >> 10} KB`);
