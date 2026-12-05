// Pure logic: turn a wallet's raw positions plus live scores into game-day groups.
import { shortName } from "./leagues";
import type { GameScore, Position } from "./types";
import { usd } from "./money";

export type GameStatus = "live" | "upcoming" | "resolving" | "final" | "open";

export interface GameGroup {
  eventId: string;
  title: string;
  subcategory: string;
  beginAt: number | null; // unix seconds
  status: GameStatus;
  score: GameScore | null;
  positions: Position[];
  exposure: number; // cost basis of unresolved positions, $
  value: number; // current mark value of unresolved positions, $
  pnl: number; // unrealised after fees on unresolved positions, $
  bestCase: number; // largest payout one outcome of this game can produce, $
  claimable: number; // settled and payable now, $
}

export interface Totals {
  games: number;
  live: number;
  exposure: number;
  value: number;
  pnl: number;
  bestCase: number;
  claimable: number;
}

const SPORT_TAGS = new Set(["sports", "games"]);

export function isSportsPosition(p: Position): boolean {
  const m = p.eventMetadata;
  if (!m) return false;
  if (m.category === "sports") return true;
  return (m.tags ?? []).some((t) => SPORT_TAGS.has(t));
}

function toUnix(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? n : null;
}

export function deriveStatus(
  positions: Position[],
  score: GameScore | null,
  beginAt: number | null,
  eventIsLive: boolean,
  nowSec: number,
): GameStatus {
  const allResolved = positions.every((p) => p.marketMetadata?.result != null);
  if (allResolved) return "final";
  const allClosed = positions.every((p) => p.marketMetadata?.status !== "open");
  if (score?.ended || allClosed) return "resolving";
  if (score?.live) return "live";
  if (beginAt != null && beginAt > nowSec) return "upcoming";
  // Jupiter's isLive flag can stick for days on suspended games, so without a live
  // score feed only trust it inside a plausible game window after kickoff.
  const sinceKickoff = beginAt != null ? nowSec - beginAt : null;
  if (sinceKickoff != null && sinceKickoff < MAX_GAME_SECONDS && (eventIsLive || sinceKickoff < 4 * 3600)) return "live";
  return "open";
}

const MAX_GAME_SECONDS = 6 * 3600;

/**
 * Best single-outcome payout for one game. YES positions on different markets of
 * the same event are mutually exclusive (only one champion, one winner), so count
 * the largest YES payout plus every NO payout, which can all pay together.
 */
export function bestCasePayout(open: Position[]): number {
  let bestYes = 0;
  let nos = 0;
  for (const p of open) {
    const pay = usd(p.payoutUsd);
    if (p.isYes) bestYes = Math.max(bestYes, pay);
    else nos += pay;
  }
  return bestYes + nos;
}

export function groupByGame(
  positions: Position[],
  scores: Record<string, GameScore>,
  nowSec = Math.floor(Date.now() / 1000),
): { games: GameGroup[]; other: Position[] } {
  const byEvent = new Map<string, Position[]>();
  const other: Position[] = [];
  for (const p of positions) {
    if (p.claimed) continue;
    if (!isSportsPosition(p)) {
      other.push(p);
      continue;
    }
    const list = byEvent.get(p.eventId) ?? [];
    list.push(p);
    byEvent.set(p.eventId, list);
  }

  const games: GameGroup[] = [];
  for (const [eventId, ps] of byEvent) {
    const meta = ps[0].eventMetadata;
    const score = scores[eventId] ?? null;
    const beginAt = toUnix(meta.beginAt);
    const status = deriveStatus(ps, score, beginAt, meta.isLive, nowSec);
    const open = ps.filter((p) => p.marketMetadata?.result == null);
    const exposure = open.reduce((s, p) => s + allInCost(p), 0);
    const value = open.reduce((s, p) => s + usd(p.valueUsd ?? p.sizeUsd), 0);
    const pnl = open.reduce((s, p) => s + usd(p.pnlUsdAfterFees ?? p.pnlUsd), 0);
    const bestCase = bestCasePayout(open);
    const claimable = ps.filter((p) => p.claimable).reduce((s, p) => s + usd(p.payoutUsd), 0);
    games.push({
      eventId,
      title: meta.title,
      subcategory: meta.subcategory,
      beginAt,
      status,
      score,
      positions: ps.sort((a, b) => usd(b.sizeUsd) - usd(a.sizeUsd)),
      exposure,
      value,
      pnl,
      bestCase,
      claimable,
    });
  }

  const rank: Record<GameStatus, number> = { live: 0, upcoming: 1, open: 2, resolving: 3, final: 4 };
  games.sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (a.status === "upcoming") return (a.beginAt ?? 0) - (b.beginAt ?? 0);
    return b.exposure - a.exposure;
  });
  return { games, other };
}

export function totals(games: GameGroup[]): Totals {
  return games.reduce<Totals>(
    (t, g) => ({
      games: t.games + 1,
      live: t.live + (g.status === "live" ? 1 : 0),
      exposure: t.exposure + g.exposure,
      value: t.value + g.value,
      pnl: t.pnl + g.pnl,
      bestCase: t.bestCase + g.bestCase,
      claimable: t.claimable + g.claimable,
    }),
    { games: 0, live: 0, exposure: 0, value: 0, pnl: 0, bestCase: 0, claimable: 0 },
  );
}

/** Human label for a held side: "Chiefs YES", "Over 47.5 NO", etc. */
/** Fee Jupiter took on the way in: the gap between gross and after-fee P&L. */
export function feePaid(p: Position): number {
  if (p.pnlUsdAfterFees == null) return 0;
  return Math.max(0, usd(p.pnlUsd) - usd(p.pnlUsdAfterFees));
}

/** What actually left the wallet for this position: cost plus the fee. */
export function allInCost(p: Position): number {
  return usd(p.sizeUsd) + feePaid(p);
}

export function sideLabel(p: Position): { side: "YES" | "NO"; what: string } {
  const m = p.marketMetadata;
  const side = p.isYes ? "YES" : "NO";
  const type = (m?.sportsMarketType ?? "").toLowerCase();
  const line = m?.sportsLine != null && m.sportsLine !== "" ? Number(m.sportsLine) : null;
  let what = m?.team?.name ? shortName(m.team.name) : (m?.title ?? p.marketId);
  if (line != null && type.includes("total")) what = `${m.title} ${line}`;
  else if (line != null && type.includes("spread")) what = `${what} ${line > 0 ? "+" : ""}${line}`;
  return { side, what };
}

/** Subcategories (leagues) a wallet is active in, most exposure first. */
export function leaguesHeld(games: GameGroup[]): string[] {
  const acc = new Map<string, number>();
  for (const g of games) acc.set(g.subcategory, (acc.get(g.subcategory) ?? 0) + g.exposure);
  return [...acc.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).filter(Boolean);
}
