// Film captures: phone scenes at 3x device pixels, the desktop board at 1920 wide, plus the
// stills the transitions are built from. Runs against a production server (never `next dev`:
// its badge would be on camera).
//   node scripts/film/record.mjs [baseUrl] [segment,...]
// Output: out/film/src/<segment>.webm and out/film/src/<segment>.png
import { chromium } from "playwright";
import { mkdirSync, renameSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3001";
const ONLY = (process.argv[3] ?? "").split(",").filter(Boolean);
const OUT = join(process.cwd(), "out", "film", "src");
mkdirSync(OUT, { recursive: true });

const PHONE = { width: 390, height: 844 };
const PHONE_PX = { width: 1170, height: 2532 };
const DESK = { width: 1920, height: 1080 };
const SINGLE_CODE = process.env.SINGLE_CODE ?? "POLY-1469057:POLY-7398365-0";

const FIVE = ["epl", "ucl", "nfl", "nba", "nhl"];
const SEED = {
  stake: 5, cap: 50, armed: false, allSports: false, onboarded: true,
  leagues: [...FIVE, "lal", "ufc"], picks: [], seen: [], comboMode: false, slip: [], combos: [],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A finger: pointer events with easing, the way the swipe card listens for them. */
async function swipe(page, from, to, ms = 420) {
  const steps = Math.round(ms / 16);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = 1 - Math.pow(1 - t, 3);
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await sleep(16);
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

/** A drawn cursor for the desktop scene: Playwright's mouse has no pointer of its own. */
const CURSOR = `
(() => {
  const c = document.createElement("div");
  c.id = "film-cursor";
  c.style.cssText = "position:fixed;z-index:2147483647;left:-50px;top:-50px;width:22px;height:30px;pointer-events:none;transition:transform 80ms";
  c.innerHTML = '<svg width="22" height="30" viewBox="0 0 22 30"><path d="M2 2 L2 24 L8 18 L12 28 L16 26 L12 17 L20 17 Z" fill="#e8ecf2" stroke="#0f1620" stroke-width="1.5"/></svg>';
  document.body.appendChild(c);
  window.addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
  window.addEventListener("mousedown", () => { c.style.transform = "scale(0.85)"; }, true);
  window.addEventListener("mouseup", () => { c.style.transform = ""; }, true);
})();`;

/** Glide the mouse to an element's centre, then click it. */
async function glideClick(page, locator, ms = 500) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("no box for locator");
  const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const from = await page.evaluate(() => {
    const c = document.getElementById("film-cursor");
    return c ? { x: parseFloat(c.style.left) || 960, y: parseFloat(c.style.top) || 540 } : { x: 960, y: 540 };
  });
  const steps = Math.round(ms / 16);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await sleep(16);
  }
  await sleep(120);
  await page.mouse.down();
  await sleep(70);
  await page.mouse.up();
}

const SEGMENTS = {
  /** Scene 2: the desktop board. Football, Premier League, scroll, Basketball. */
  async "web-board"(page) {
    await page.goto(`${BASE}/`);
    await page.getByText("On now").waitFor();
    await page.locator("article").first().waitFor();
    await page.evaluate(CURSOR);
    await page.mouse.move(1300, 700);
    await sleep(1600);
    await glideClick(page, page.getByRole("button", { name: "Football", exact: true }), 700);
    await sleep(1300);
    await glideClick(page, page.getByRole("button", { name: /Premier League/ }).first(), 600);
    await page.getByText("Finding games").waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
    await sleep(1200);
    await page.mouse.move(1100, 760);
    await scrollBy(page, 520, 1800);
    await sleep(1200);
    await scrollBy(page, -520, 700);
    await sleep(500);
    await glideClick(page, page.getByRole("button", { name: "Basketball", exact: true }), 700);
    await page.getByText("Finding games").waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
    await sleep(2200);
  },
  /** Transition stills: the desktop board and the phone board, same leagues. */
  async "shot-web-board"(page) {
    await page.goto(`${BASE}/`);
    await page.getByText("On now").waitFor();
    await page.locator("article").first().waitFor();
    await sleep(2500);
    await page.screenshot({ path: join(OUT, "shot-web-board.png") });
  },
  async "shot-phone-board"(page) {
    await page.goto(`${BASE}/`);
    await page.getByText("On now").waitFor();
    await page.locator("article").first().waitFor();
    await sleep(2500);
    await page.screenshot({ path: join(OUT, "shot-phone-board.png") });
  },
  async "shot-phone-share"(page) {
    await page.goto(`${BASE}/s/${SINGLE_CODE}`);
    await page.getByText(/Your call/).waitFor();
    await sleep(1500);
    await page.screenshot({ path: join(OUT, "shot-phone-share.png") });
  },
  /** Scene 4: first visit, two leagues on, the board, GO, one swipe right. */
  async "phone-find"(page) {
    await page.goto(`${BASE}/`);
    await page.getByText("What do you follow?").waitFor();
    await sleep(1500);
    await page.getByRole("button", { name: /La Liga/ }).click();
    await sleep(600);
    await page.getByRole("button", { name: /UFC/ }).first().click();
    await sleep(800);
    await page.getByRole("button", { name: "Show me games" }).click();
    await page.getByText("On now").waitFor();
    await page.locator("article").first().waitFor();
    await sleep(2200);
    await page.getByText("Go", { exact: true }).click();
    await page.getByText(/to win/).first().waitFor();
    await sleep(2200);
    await swipe(page, { x: 195, y: 360 }, { x: 440, y: 330 }, 460);
    await sleep(2600);
  },
  /** Scene 5: combo on, three swipes right, the slip bar. */
  async "phone-combo"(page) {
    await page.goto(`${BASE}/chaos`);
    await page.getByText(/to win/).first().waitFor();
    await sleep(1400);
    const toggle = page.getByRole("button", { name: /Combo slip/ });
    if (!((await toggle.getAttribute("class")) ?? "").includes("border-live")) {
      await toggle.click();
      await sleep(800);
    }
    for (let i = 0; i < 3; i++) {
      await swipe(page, { x: 195, y: 360 }, { x: 440, y: 330 }, 420);
      await sleep(1300);
    }
    await sleep(1800);
  },
  /** Scene 10 fallback: the recipient's share page, tap the fade. */
  async "phone-share"(page) {
    await page.goto(`${BASE}/s/${SINGLE_CODE}`);
    await page.getByText(/Your call/).waitFor();
    await sleep(2400);
    await page.getByRole("link", { name: /^Fade / }).click();
    await page.getByText(/Connect the wallet|Stake/).waitFor();
    await sleep(2400);
  },
};

// Phone scenes need a real 3x screencast: Chromium only honours deviceScaleFactor for the
// video stream when the whole browser runs at that scale, so phone and desktop get their own browser.
const browsers = {
  phone: await chromium.launch({ headless: true, args: ["--force-device-scale-factor=3"] }),
  desk: await chromium.launch({ headless: true }),
};
const names = ONLY.length ? ONLY : Object.keys(SEGMENTS);
for (const name of names) {
  const fn = SEGMENTS[name];
  if (!fn) {
    console.error("unknown segment", name);
    continue;
  }
  const desktop = name.includes("web");
  const still = name.startsWith("shot-");
  const browser = desktop ? browsers.desk : browsers.phone;
  const context = await browser.newContext({
    viewport: desktop ? DESK : PHONE,
    deviceScaleFactor: desktop ? 1 : 3,
    isMobile: !desktop,
    hasTouch: false,
    colorScheme: "dark",
    ...(still ? {} : { recordVideo: { dir: OUT, size: desktop ? DESK : PHONE_PX } }),
  });
  const seed = name === "phone-find" ? { ...SEED, onboarded: false, leagues: FIVE } : name === "phone-combo" ? { ...SEED, comboMode: true } : SEED;
  await context.addInitScript((s) => {
    window.localStorage.setItem("gameday.chaos.v1", JSON.stringify(s));
  }, seed);
  const page = await context.newPage();
  if (!desktop) await page.addStyleTag({ content: "* { cursor: none !important }" }).catch(() => {});
  try {
    await fn(page);
    console.log("ok", name);
  } catch (e) {
    console.error("FAILED", name, e.message);
    await page.screenshot({ path: join(OUT, `${name}-failed.png`) }).catch(() => {});
  }
  const video = still ? null : page.video();
  await context.close();
  if (video) {
    const path = await video.path();
    const dest = join(OUT, `${name}.webm`);
    if (existsSync(dest)) unlinkSync(dest);
    renameSync(path, dest);
  }
}
await browsers.phone.close();
await browsers.desk.close();
console.log("done");
