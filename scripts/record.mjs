// Records the demo screen segments as phone-shaped videos against a running server.
//   node scripts/record.mjs [baseUrl] [segment,...]
// Output: out/video/<segment>.webm. Convert with ffmpeg afterwards.
import { chromium } from "playwright";
import { mkdirSync, renameSync, existsSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3001";
const ONLY = (process.argv[3] ?? "").split(",").filter(Boolean);
const OUT = join(process.cwd(), "out", "video");
mkdirSync(OUT, { recursive: true });

const VIEW = { width: 390, height: 844 };
const SEEDED = {
  stake: 5, cap: 50, armed: false, allSports: false, onboarded: true,
  leagues: ["epl", "ucl", "elc", "lal", "nfl", "nba", "nhl", "ufc"],
  picks: [], seen: [], comboMode: false, slip: [], combos: [],
};
const COMBO_CODE = process.env.COMBO_CODE ?? "";
const SINGLE_CODE = process.env.SINGLE_CODE ?? "POLY-1342050:POLY-6871205-0";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Finger-style drag with pointer events, which the swipe card listens to. */
async function swipe(page, from, to, steps = 18) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = 1 - Math.pow(1 - t, 2);
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await sleep(14);
  }
  await page.mouse.up();
}

async function scrollBy(page, px, ms = 900) {
  const steps = Math.max(1, Math.round(ms / 30));
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px / steps);
    await sleep(30);
  }
}

const SEGMENTS = {
  async "01-favourites"(page) {
    await page.goto(`${BASE}/`);
    await page.getByText("What do you follow?").waitFor();
    await sleep(1800);
    await page.getByRole("button", { name: /La Liga/ }).click();
    await sleep(700);
    await page.getByRole("button", { name: /UFC/ }).first().click();
    await sleep(900);
    await page.getByRole("button", { name: "Show me games" }).click();
    await page.getByText("On now").waitFor();
    await sleep(2500);
  },
  async "02-board"(page) {
    await page.goto(`${BASE}/`);
    await page.getByText("On now").waitFor();
    await page.locator("article").first().waitFor();
    await sleep(1500);
    await scrollBy(page, 900, 2600);
    await sleep(900);
    await scrollBy(page, -900, 900);
    await sleep(600);
    await page.getByRole("button", { name: "Football", exact: true }).click();
    await sleep(1400);
    await page.getByRole("button", { name: /Premier League/ }).first().click();
    await page.getByText("Finding games").waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
    await sleep(1400);
    await scrollBy(page, 500, 1600);
    await sleep(2000);
  },
  async "03-chaos"(page) {
    await page.goto(`${BASE}/chaos`);
    await page.getByText(/to win/).first().waitFor();
    await sleep(2200);
    const c = { x: 195, y: 330 };
    await swipe(page, c, { x: 195, y: 40 });
    await sleep(1600);
    await swipe(page, c, { x: 420, y: 330 });
    await sleep(2600);
  },
  async "04-trade-amount"(page) {
    await page.goto(`${BASE}/dev/trade?stage=${encodeURIComponent("Buy · enter amount")}`);
    await page.getByRole("button", { name: /Get quote|Swap SOL/ }).first().waitFor();
    await sleep(600);
    await page.getByRole("button", { name: /Get quote/ }).waitFor();
    await sleep(3200);
  },
  async "04-trade-review"(page) {
    await page.goto(`${BASE}/dev/trade?stage=${encodeURIComponent("Buy · review")}`);
    await page.getByText("You pay").waitFor();
    await sleep(3600);
  },
  async "04-trade-done"(page) {
    await page.goto(`${BASE}/dev/trade?stage=${encodeURIComponent("Buy · done")}`);
    await page.getByRole("button", { name: "Done" }).first().waitFor();
    await sleep(600);
    await page.getByText("Pays").waitFor();
    await sleep(2800);
  },
  async "05-combo"(page) {
    await page.goto(`${BASE}/chaos`);
    await page.getByText(/to win/).first().waitFor();
    await sleep(1600);
    const toggle = page.getByRole("button", { name: /Combo slip/ });
    if (!((await toggle.getAttribute("class")) ?? "").includes("border-live")) {
      await toggle.click();
      await sleep(900);
    }
    // The arrow buttons are the tap alternative to a swipe; deterministic under recording.
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: "Pick right side" }).click();
      await sleep(1500);
    }
    await page.getByText(/→ ~\$/).click();
    await page.getByText("Pays if all win").waitFor();
    await sleep(3200);
  },
  async "06-share-page"(page) {
    await page.goto(`${BASE}/s/${SINGLE_CODE}`);
    await page.getByText("Back either side").waitFor();
    await sleep(2600);
    await page.getByRole("link", { name: /^Back / }).nth(1).click();
    await page.getByText(/Connect the wallet|Stake/).waitFor();
    await page.getByText("Finding games").waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
    await sleep(2600);
  },
  async "06-share-combo"(page) {
    if (!COMBO_CODE) return;
    await page.goto(`${BASE}/s/${COMBO_CODE}`);
    await page.getByText("Take this slip").waitFor();
    await sleep(3000);
  },
  async "07-picks-live"(page) {
    await page.goto(`${BASE}/dev/picks?only=live`);
    await page.getByText("Cash out").waitFor();
    await sleep(3400);
  },
};

const browser = await chromium.launch({ headless: true });
const names = ONLY.length ? ONLY : Object.keys(SEGMENTS);
for (const name of names) {
  const fn = SEGMENTS[name];
  if (!fn) {
    console.error("unknown segment", name);
    continue;
  }
  const context = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: false,
    colorScheme: "dark",
    recordVideo: { dir: OUT, size: VIEW },
  });
  await context.addInitScript((seed) => {
    if (!window.localStorage.getItem("gameday.chaos.v1")) window.localStorage.setItem("gameday.chaos.v1", JSON.stringify(seed));
  }, name === "01-favourites" ? { ...SEEDED, onboarded: false, leagues: ["epl", "ucl", "nfl", "nba", "nhl"] } : name.startsWith("05") ? { ...SEEDED, comboMode: true } : SEEDED);
  const page = await context.newPage();
  await page.addStyleTag({ content: "* { cursor: none !important }" }).catch(() => {});
  try {
    await fn(page);
    console.log("ok", name);
  } catch (e) {
    console.error("FAILED", name, e.message);
    await page.screenshot({ path: join(OUT, `${name}-failed.png`) }).catch(() => {});
  }
  const video = page.video();
  await context.close();
  const path = await video.path();
  const dest = join(OUT, `${name}.webm`);
  if (existsSync(dest)) unlinkSync(dest);
  renameSync(path, dest);
}
await browser.close();
console.log("done:", readdirSync(OUT).join(", "));
