// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { bestCasePayout, deriveStatus, groupByGame, isSportsPosition, sideLabel, totals } from "./gameday";
import type { GameScore, Position } from "./types";

function pos(over: Partial<Position> & { eventId: string }): Position {
  return {
    pubkey: "p" + Math.random(),
    ownerPubkey: "o",
    market: "m",
    marketId: "POLY-1",
    isYes: true,
    contractsDecimal: "10",
    totalCostUsd: "5000000",
    sizeUsd: "5000000",
    valueUsd: "6000000",
    avgPriceUsd: "500000",
    markPriceUsd: "600000",
    sellPriceUsd: "590000",
    pnlUsd: "1000000",
    pnlUsdPercent: 20,
    pnlUsdAfterFees: "900000",
    payoutUsd: "10000000",
    claimable: false,
    claimed: false,
    openedAt: 0,
    settlementDate: null,
    eventMetadata: {
      eventId: over.eventId,
      title: "A vs B",
      subtitle: "",
      isActive: true,
      beginAt: null,
      category: "sports",
      subcategory: "nfl",
      imageUrl: null,
      isLive: false,
      tags: ["sports"],
      closeTime: 0,
    },
    marketMetadata: {
      marketId: "POLY-1",
      eventId: over.eventId,
      provider: "polymarket",
      title: "A",
      subtitle: "",
      description: "",
      status: "open",
      result: null,
      closeTime: 0,
      openTime: 0,
      isTeamMarket: true,
      team: { name: "A", imageUrl: null, color: null, abbreviation: "a" },
      sportsLine: null,
      sportsMarketType: null,
      periodType: null,
      periodNumber: null,
      marketOptions: [],
    } as Position["marketMetadata"],
    ...over,
  };
}

test("sports vs other split and money sums", () => {
  const crypto = pos({ eventId: "E2" });
  crypto.eventMetadata = { ...crypto.eventMetadata, category: "crypto", tags: ["crypto"] };
  const { games, other } = groupByGame([pos({ eventId: "E1" }), pos({ eventId: "E1" }), crypto], {}, 1000);
  assert.equal(games.length, 1);
  assert.equal(other.length, 1);
  assert.equal(Math.round(games[0].exposure * 100) / 100, 10.2); // cost plus the fee Jupiter took
  assert.equal(games[0].value, 12);
  assert.equal(games[0].pnl, 1.8); // after fees
  assert.equal(games[0].bestCase, 10); // two YES on one game: only one can pay
  assert.equal(totals(games).games, 1);
  const won = pos({ eventId: "E3", claimable: true });
  won.marketMetadata = { ...won.marketMetadata, result: "yes", status: "closed" };
  const g3 = groupByGame([won], {}, 1000).games[0];
  assert.equal(g3.status, "final");
  assert.equal(g3.exposure, 0);
  assert.equal(g3.claimable, 10);
  assert.ok(!isSportsPosition(crypto));
});

test("status derivation", () => {
  const now = 1_000_000;
  const live: GameScore = { live: true, ended: false } as GameScore;
  const ended: GameScore = { live: false, ended: true } as GameScore;
  const p = [pos({ eventId: "E" })];
  assert.equal(deriveStatus(p, ended, null, false, now), "resolving");
  const closed = [pos({ eventId: "E" })];
  closed[0].marketMetadata = { ...closed[0].marketMetadata, status: "closed" };
  assert.equal(deriveStatus(closed, null, null, false, now), "resolving");
  assert.equal(deriveStatus(p, live, null, false, now), "live");
  assert.equal(deriveStatus(p, null, now + 3600, false, now), "upcoming");
  assert.equal(deriveStatus(p, null, now - 600, false, now), "live");
  assert.equal(deriveStatus(p, null, now - 5 * 3600, false, now), "open");
  // Jupiter's isLive flag sticks on suspended games: a 20h-old "live" event is not live.
  assert.equal(deriveStatus(p, null, now - 20 * 3600, true, now), "open");
  assert.equal(deriveStatus(p, null, now - 5 * 3600, true, now), "live");
});

test("best case counts one YES per game plus every NO", () => {
  const yesA = pos({ eventId: "E", isYes: true, payoutUsd: "100000000" });
  const yesB = pos({ eventId: "E", isYes: true, payoutUsd: "70000000" });
  const yesC = pos({ eventId: "E", isYes: true, payoutUsd: "30000000" });
  const noD = pos({ eventId: "E", isYes: false, payoutUsd: "20000000" });
  assert.equal(bestCasePayout([yesA, yesB, yesC, noD]), 120);
  const { games } = groupByGame([yesA, yesB, yesC, noD], {}, 1000);
  assert.equal(games[0].bestCase, 120);
  assert.equal(totals(games).bestCase, 120);
});

test("pnl is after fees", () => {
  const p = pos({ eventId: "E", pnlUsd: "1000000", pnlUsdAfterFees: "900000" });
  assert.equal(groupByGame([p], {}, 1000).games[0].pnl, 0.9);
});

test("ordering: live first, then upcoming by kickoff, final last", () => {
  const now = 1_000_000;
  const a = pos({ eventId: "UP2" }); a.eventMetadata.beginAt = String(now + 7200);
  const b = pos({ eventId: "UP1" }); b.eventMetadata.beginAt = String(now + 600);
  const c = pos({ eventId: "LIVE" }); c.eventMetadata.isLive = true; c.eventMetadata.beginAt = String(now - 600);
  const d = pos({ eventId: "FIN" }); d.marketMetadata = { ...d.marketMetadata, result: "yes" };
  const { games } = groupByGame([a, b, c, d], {}, now);
  assert.deepEqual(games.map((g) => g.eventId), ["LIVE", "UP1", "UP2", "FIN"]);
});

test("side labels for spreads and totals", () => {
  const spread = pos({ eventId: "E" });
  spread.marketMetadata = { ...spread.marketMetadata, sportsMarketType: "spread", sportsLine: -3.5 };
  assert.deepEqual(sideLabel(spread), { side: "YES", what: "A -3.5" });
  const total = pos({ eventId: "E", isYes: false });
  total.marketMetadata = { ...total.marketMetadata, title: "Over", sportsMarketType: "total", sportsLine: 47.5, team: null };
  assert.deepEqual(sideLabel(total), { side: "NO", what: "Over 47.5" });
});
