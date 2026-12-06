// Renders a scene from scenes.html as a frame sequence (then an mp4) or a single PNG.
//   node scripts/film/scenes.mjs <scene> <name> <seconds> [key=value ...]
//   node scripts/film/scenes.mjs frame frame 0        → out/film/png/frame.png (alpha)
// Frames go to out/film/frames/<name>/, the clip to out/film/seg/<name>.mp4.
import { chromium } from "playwright";
import { mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const [scene, name, secArg, ...kv] = process.argv.slice(2);
if (!scene || !name) throw new Error("usage: scenes.mjs <scene> <name> <seconds> [k=v...]");
const seconds = Number(secArg ?? 0);
const FPS = 30;
const params = new URLSearchParams({ scene });
for (const p of kv) {
  const i = p.indexOf("=");
  let v = p.slice(i + 1);
  if (/\.(png|jpg|webp)$/i.test(v)) v = pathToFileURL(resolve(v)).href;
  params.set(p.slice(0, i), v);
}
const url = `${pathToFileURL(resolve("scripts/film/scenes.html")).href}?${params}`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(url);
await page.evaluate(() => window.ready);
await page.waitForTimeout(200);

if (seconds === 0) {
  mkdirSync("out/film/png", { recursive: true });
  // ?t= picks the moment of the scene to freeze; the default is its first frame.
  await page.evaluate((t) => window.render(t), Number(params.get("t") ?? 0));
  await page.screenshot({ path: join("out/film/png", `${name}.png`), omitBackground: true });
  console.log("png", name);
} else {
  const dir = join("out/film/frames", name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const n = Math.round(seconds * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.render(t), i / FPS);
    await page.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.png`) });
  }
  mkdirSync("out/film/seg", { recursive: true });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "%04d.png"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", join("out/film/seg", `${name}.mp4`)], { stdio: "inherit" });
  console.log("clip", name, `${n} frames`);
}
await browser.close();
