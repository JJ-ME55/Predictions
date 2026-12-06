// Renders every draft card to EVENS_FILM/09_DRAFTS/png/<card>.png (1920×1080) and a contact sheet.
//   node EVENS_FILM/09_DRAFTS/render.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const cards = ["logo_dark", "logo_white_alpha", "symbol_orange_alpha", "lockup", "opening", "one_game", "two_sides", "on_chain", "back_your_pick", "fade_your_mate", "same_game", "built", "closing", "corner_bug", "lower_third"];
const alpha = new Set(["logo_white_alpha", "symbol_orange_alpha"]);
mkdirSync("EVENS_FILM/09_DRAFTS/png", { recursive: true });
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
for (const c of cards) {
  await p.goto(`${pathToFileURL(resolve("EVENS_FILM/09_DRAFTS/cards.html")).href}?card=${c}`);
  await p.evaluate(() => window.ready);
  await p.waitForTimeout(150);
  await p.screenshot({ path: `EVENS_FILM/09_DRAFTS/png/${c}.png`, omitBackground: alpha.has(c) });
  console.log("card", c);
}
await b.close();
