// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addLeg, buildDeck, cardFor, estimateCombo, legFrom, makePick, mult, sessionTotals, whenLabel, type Pick } from "./chaos";
import type { Market, PredictionEvent } from "./types";

function mkt(title: string, buyYes: number, over: Partial<Market> = {}): Market {
  return {
    marketId: "M-" + title,
    eventId: "E",
    provider: "polymarket",
    title,
    status: "open",
    result: null,
    openTime: 0,
    closeTime: 0,
    isTeamMarket: true,
    team: { name: title, imageUrl: null, color: null, abbreviation: title.slice(0, 3) },
    sportsLine: null,
    sportsMarketType: "moneyline",
    outcomes: ["Hawks", "Heat"],
    pricing: { buyYesPriceUsd: buyYes, sellYesPriceUsd: buyYes - 10000, buyNoPriceUsd: 0, sellNoPriceUsd: 0, volume: 0 },
    imageUrl: null,
    ...over,
  };
}

function ev(id: string, over: Partial<PredictionEvent> & { markets: Market[] }): PredictionEvent {
  return {
    eventId: id,
    isActive: true,
    isLive: false,
    category: "sports",
    subcategory: "nba",
    tags: [],
    metadata: { eventId: id, title: "Hawks vs. Heat", subtitle: "", isLive: false, closeTime: 0, imageUrl: null },
    volumeUsd: "1000000",
    volume24hr: "0",
    beginAt: "100",
    closeCondition: "",
    ...over,
  };
}

test("cardFor keeps outcome order and prices in dollars", () => {
  const c = cardFor(ev("E1", { markets: [mkt("Heat", 610000), mkt("Hawks", 400000)] }));
  assert.ok(c);
  assert.equal(c.left.name, "Hawks");
  assert.equal(c.right.name, "Heat");
  assert.equal(c.left.price, 0.4);
  assert.equal(c.left.payoutFor(10), 25);
  assert.equal(c.draw, null);
});

test("cardFor splits out a soccer draw", () => {
  const c = cardFor(
    ev("E2", {
      subcategory: "epl",
      markets: [
        mkt("Arsenal", 500000, { outcomes: ["Arsenal", "Draw", "Spurs"] }),
        mkt("Draw", 250000, { outcomes: ["Arsenal", "Draw", "Spurs"] }),
        mkt("Spurs", 300000, { outcomes: ["Arsenal", "Draw", "Spurs"] }),
      ],
    }),
  );
  assert.ok(c);
  assert.equal(c.left.name, "Arsenal");
  assert.equal(c.right.name, "Spurs");
  assert.equal(c.draw?.name, "Draw");
});

test("cardFor rejects decided or one-sided games", () => {
  assert.equal(cardFor(ev("E3", { markets: [mkt("A", 1000000), mkt("B", 6000)] })), null);
  assert.equal(cardFor(ev("E4", { markets: [mkt("A", 500000)] })), null);
  assert.equal(cardFor(ev("E5", { markets: [mkt("A", 500000, { sportsMarketType: "spreads" }), mkt("B", 500000)] })), null);
});

function meta(id: string, closeTime: number | string) {
  return { eventId: id, title: "Hawks vs. Heat", subtitle: "", isLive: false, closeTime, imageUrl: null };
}

test("buildDeck: live first, ending soonest, then kickoff; league filter; skip set", () => {
  const events = [
    ev("U2", { beginAt: "200", markets: [mkt("A", 500000), mkt("B", 500000)] }),
    ev("L1", { isLive: true, metadata: meta("L1", 900), markets: [mkt("A", 500000), mkt("B", 500000)] }),
    ev("U1", { beginAt: "100", markets: [mkt("A", 500000), mkt("B", 500000)] }),
    ev("L2", { isLive: true, metadata: meta("L2", 300), markets: [mkt("A", 500000), mkt("B", 500000)] }),
    ev("T1", { isLive: true, subcategory: "wta", metadata: meta("T1", "1970-01-01T00:00:10Z"), markets: [mkt("A", 500000), mkt("B", 500000)] }),
    ev("S1", { isLive: true, markets: [mkt("A", 500000), mkt("B", 500000)] }),
  ];
  const deck = buildDeck(events, { leagues: ["nba"], skip: new Set(["S1"]) });
  assert.deepEqual(
    deck.map((c) => c.eventId),
    ["L2", "L1", "U1", "U2"],
  );
  // Every sport, nothing skipped: the live game that closes earliest leads, whatever its volume.
  const all = buildDeck(events, { leagues: [], skip: new Set() });
  assert.deepEqual(all.slice(0, 4).map((c) => c.eventId), ["S1", "T1", "L2", "L1"]);
});

test("sessionTotals marks demo picks at current prices and ignores failed orders", () => {
  const c = cardFor(ev("E1", { markets: [mkt("Hawks", 400000), mkt("Heat", 610000)] }))!;
  const a = makePick(c, c.left, 10, "demo"); // 25 contracts at 40¢
  const b: Pick = { ...makePick(c, c.right, 10, "live"), status: "failed" };
  const t = sessionTotals([a, b], new Map([[c.left.marketId, 0.6]]));
  assert.equal(t.picks, 1);
  assert.equal(t.spent, 10);
  assert.equal(t.value, 15);
  assert.equal(t.pnl, 5);
  assert.equal(t.ifAllWin, 25);
});

test("whenLabel reads like a person", () => {
  const now = new Date(2026, 11, 2, 14, 0); // Wed 2 Dec, 2pm local
  const at = (h: number, m = 0, dayOffset = 0) => new Date(2026, 11, 2 + dayOffset, h, m).getTime() / 1000;
  assert.equal(whenLabel(at(14, 25), now), "in 25 min");
  assert.equal(whenLabel(at(19, 30), now), "tonight at 7:30pm");
  assert.equal(whenLabel(at(16), now), "today at 4pm");
  assert.equal(whenLabel(at(20, 0, 1), now), "tomorrow at 8pm");
  assert.equal(whenLabel(at(0, 0, 1), now), "tonight at midnight");
  assert.equal(whenLabel(at(1, 30, 1), now), "tonight at 1:30am");
  assert.equal(whenLabel(at(0, 30, 1), new Date(2026, 11, 2, 9, 0)), "tomorrow at 12:30am");
  assert.equal(whenLabel(at(15, 0, 3), now), "Sat at 3pm");
  assert.equal(whenLabel(at(13, 0, 0), now), "now");
  assert.equal(whenLabel(null, now), "soon");
});

test("mult reads like a bookie multiplier", () => {
  assert.equal(mult(0.41), "2.4x");
  assert.equal(mult(0.5), "2.0x");
  assert.equal(mult(0.08), "13x");
  assert.equal(mult(0), "\u2014");
});

test("combo slip: one leg per game, estimate multiplies the odds", () => {
  const a = cardFor(ev("A", { markets: [mkt("Hawks", 400000), mkt("Heat", 610000)] }))!;
  const b = cardFor(ev("B", { markets: [mkt("Hawks", 500000), mkt("Heat", 520000)] }))!;
  let slip = addLeg([], legFrom(a, a.left));
  slip = addLeg(slip, legFrom(b, b.right));
  assert.equal(slip.length, 2);
  // Picking the other side of game A replaces the first leg rather than adding a third.
  slip = addLeg(slip, legFrom(a, a.right));
  assert.equal(slip.length, 2);
  assert.equal(slip.find((l) => l.eventId === "A")?.side, "Heat");
  // $5 at 0.61 and 0.52: 5 / 0.61 / 0.52
  assert.ok(Math.abs(estimateCombo(slip, 5) - 5 / 0.61 / 0.52) < 1e-9);
  assert.equal(estimateCombo([], 5), 0);
});

test("people sports: surnames and clean titles", async () => {
  const { cleanTitle, shortName, sideLabel } = await import("./leagues");
  assert.equal(sideLabel("ufc", "Ian Machado Garry", "ian1"), "Garry");
  assert.equal(sideLabel("boxing", "Vergil Ortiz Jr", "ortiz"), "Ortiz");
  assert.equal(sideLabel("nba", "Boston Celtics", "BOS"), "BOS");
  assert.equal(cleanTitle("ufc", "UFC Fight Night: Yaroslav Amosov vs. Ian Machado Garry (Welterweight, Main Card)"), "Yaroslav Amosov v Ian Machado Garry");
  assert.equal(cleanTitle("atp", "Soma Bay 2: Svyatoslav Gulin vs Leo Borg"), "Svyatoslav Gulin v Leo Borg");
  assert.equal(cleanTitle("epl", "Chelsea FC vs. Liverpool FC"), "Chelsea v Liverpool");
  assert.equal(shortName("AFC Bournemouth"), "Bournemouth");
  assert.equal(shortName("RC Celta de Vigo"), "Celta de Vigo");
  assert.equal(shortName("Athletic Club"), "Athletic Club");
});

test("share links round-trip and read like a person", async () => {
  const { decodeSlip, encodeSlip, slipHeadline, slipMult } = await import("./share");
  const legs = [
    { eventId: "POLY-1", marketId: "POLY-1-0", isYes: true },
    { eventId: "POLY-2", marketId: "POLY-2-1", isYes: false },
  ];
  const code = encodeSlip(legs);
  assert.equal(code, "POLY-1:POLY-1-0,POLY-2:POLY-2-1.n");
  assert.deepEqual(decodeSlip(code), legs);
  assert.equal(decodeSlip("junk;drop"), null);
  assert.equal(decodeSlip(""), null);
  const shared = legs.map((l, i) => ({ ...l, league: "nhl", eventTitle: "A vs. B", side: i ? "B" : "A", abbr: null, color: null, imageUrl: null, price: 0.5, isLive: false, beginAt: null, fade: null, status: "open", result: null }));
  assert.equal(slipMult(shared), 4);
  assert.equal(slipHeadline(shared), "2-leg combo · 4.0x");
  assert.equal(slipHeadline([shared[0]]), "Back A at 50¢");
});
