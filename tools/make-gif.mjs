// Make docs/media/rag-end-to-end.gif from the film on the "whole pipeline" page.
// The site does not need this. Run it again only when the film or the data changes:
//   npm install --no-save playwright-core
//   CHROME=/path/to/chrome FFMPEG=/path/to/ffmpeg node tools/make-gif.mjs
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCENES, filmStory, frame } from "../docs/js/pipeline-film.js";

const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright-core");
const FPS = 12.5; // GIF times are whole hundredths of a second: this is exactly 8.
const WORKERS = 4;
const load = (name) => JSON.parse(readFileSync(new URL(`../docs/data/${name}.json`, import.meta.url), "utf8"));
const story = filmStory({ pages: load("handbook").pages, questions: load("questions").questions, dictionary: load("word-vectors") });
const frames = SCENES.flatMap((scene, i) =>
  Array.from({ length: Math.round(scene.seconds * FPS) }, (_, n) => frame(story, i, n / FPS, { withCaption: true })));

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

const out = new URL("../docs/media/rag-end-to-end.gif", import.meta.url).pathname;
const ffmpeg = spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(folder, "%04d.png"),
  "-vf", "split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", out], { stdio: "inherit" });
const [code] = await once(ffmpeg, "close");
rmSync(folder, { recursive: true });
if (code) throw new Error(`ffmpeg stopped with code ${code}`);
console.log(`${frames.length} frames, ${readFileSync(out).length >> 10} KB`);
