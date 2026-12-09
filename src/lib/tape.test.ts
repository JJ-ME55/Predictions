// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { pairUp, type TapeRow } from "./tapePairs";
import { cleanTitle, leagueMeta } from "./leagues";

const row = (id: string, owner: string, eventId: string, marketId: string, isYes = true): TapeRow => ({
  id, owner, eventId, marketId, isYes, league: "ucl", game: "A v B", pick: "A", amountUsd: 10, price: 0.5, at: 0, share: "", vs: null,
});

test("pairUp links two wallets on the same game, preferring the opposite side for wallet B", () => {
  const rows = [row("1", "W1", "E1", "M1"), row("2", "W2", "E1", "M1"), row("3", "W3", "E1", "M2"), row("4", "W4", "E2", "M9")];
  pairUp(rows);
  assert.equal(rows[0].vs, "/vs/E1?a=W1&b=W3");
  assert.equal(rows[1].vs, rows[0].vs);
  assert.equal(rows[2].vs, rows[0].vs);
  assert.equal(rows[3].vs, null);
});

test("pairUp falls back to any other wallet when both are on the same side", () => {
  const rows = [row("1", "W1", "E1", "M1"), row("2", "W2", "E1", "M1")];
  pairUp(rows);
  assert.equal(rows[0].vs, "/vs/E1?a=W1&b=W2");
});

test("pairUp needs two different wallets", () => {
  const rows = [row("1", "W1", "E1", "M1"), row("2", "W1", "E1", "M2", false)];
  pairUp(rows);
  assert.equal(rows[0].vs, null);
});

test("long-tail leagues read as names and clean their titles like people sports", () => {
  assert.equal(leagueMeta("itf").name, "ITF Tour");
  assert.equal(leagueMeta("atp-doubles").name, "ATP Doubles");
  assert.equal(leagueMeta("setkameua").name, "Setka Cup");
  assert.equal(cleanTitle("itf", "M15 San Diego, CA: Henry Lieberman vs Ryan Seggerman"), "Henry Lieberman v Ryan Seggerman");
  assert.equal(cleanTitle("atp-doubles", "Monastir 3 (Doubles): Perin/Potenza vs Perego/Rahmani"), "Perin/Potenza v Perego/Rahmani");
  assert.equal(cleanTitle("isp", "Odisha FC vs. FC Goa"), "Odisha v Goa");
  assert.equal(leagueMeta("xyz").name, "XYZ");
});
