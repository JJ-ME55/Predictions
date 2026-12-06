// Renders a motion comp from motion.html as a PNG sequence (alpha when asked) and, for full-frame comps, an mp4 segment.
//   node scripts/film/motion.mjs <comp> <name> <frames> [alpha] [k=v ...]
// Sequences: EVENS_FILM/03_CAVALRY/renders/png_sequences/<name>/%04d.png. Segments: out/film/seg/<name>.mp4.
import { chromium } from "playwright";
import { mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const [comp, name, nArg, ...rest] = process.argv.slice(2);
if (!comp || !name || !nArg) throw new Error("usage: motion.mjs <comp> <name> <frames> [alpha] [k=v...]");
const alpha = rest.includes("alpha");
const FPS = 30, n = Number(nArg);
const params = new URLSearchParams({ comp });
for (const p of rest.filter((p) => p.includes("="))) { const i = p.indexOf("="); params.set(p.slice(0, i), p.slice(i + 1)); }
const url = `${pathToFileURL(resolve("scripts/film/motion.html")).href}?${params}`;
const dir = join("EVENS_FILM", "03_CAVALRY", "renders", "png_sequences", name);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(url);
await page.evaluate(() => window.ready);
await page.waitForTimeout(200);
for (let i = 0; i < n; i++) {
  await page.evaluate((t) => window.render(t), i / FPS);
  await page.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.png`), omitBackground: alpha });
}
await browser.close();
if (alpha) execFileSync("py", ["-3", "-I", "scripts/film/rgba.py", dir], { stdio: "inherit" });
if (!alpha) {
  mkdirSync("out/film/seg", { recursive: true });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "%04d.png"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", join("out/film/seg", `${name}.mp4`)], { stdio: "inherit" });
}
console.log(alpha ? "sequence" : "clip", name, `${n} frames`);
