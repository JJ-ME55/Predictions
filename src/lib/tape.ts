import "server-only";
import { jupGet } from "./jup";
import { cleanTitle, shortName } from "./leagues";
import { usd } from "./money";
import type { PredictionEvent } from "./types";

// The tape: real fills on live sports games, straight from Jupiter's public trades feed.
// Nothing here is ours; every row is someone's order that the keeper filled on-chain.

interface Trade {
  id: string;
  ownerPubkey: string;
  marketId: string;
  eventId: string;
  eventTitle: string;
  marketTitle: string;
  timestamp: number;
  action: "buy" | "sell" | string;
  side: "yes" | "no" | string;
  amountUsd: string;
  priceUsd: string;
}

export interface TapeRow {
  id: string;
  owner: string;
  eventId: string;
  marketId: string;
  isYes: boolean;
  league: string;
  game: string;
  /** What was backed: "Arsenal", or "not Arsenal" for a NO. */
  pick: string;
  amountUsd: number;
  price: number;
  at: number;
  /** The receipt link: the share page verifies this wallet's position on this market. */
  share: string;
}

export interface Tape {
  rows: TapeRow[];
  liveGames: number;
  /** Unix seconds when the feed was read; "ago" is measured from here, not from render. */
  now: number;
  /** Jupiter's feeds could not be read. */
  unavailable: boolean;
}

export async function loadTape(limit = 40): Promise<Tape> {
  const [live, trades] = await Promise.all([jupGet("/events?category=sports&filter=live&start=0&end=100", 20_000), jupGet("/trades?start=0&end=100", 10_000)]);
  const now = Date.now() / 1000;
  if (live.status !== 200 || trades.status !== 200) return { rows: [], liveGames: 0, now, unavailable: true };
  const events = new Map<string, PredictionEvent>();
  for (const e of (live.body as { data?: PredictionEvent[] }).data ?? []) events.set(e.eventId, e);
  const rows: TapeRow[] = [];
  for (const t of (trades.body as { data?: Trade[] }).data ?? []) {
    const e = events.get(t.eventId);
    if (!e || t.action !== "buy") continue;
    const isYes = t.side !== "no";
    const side = shortName(t.marketTitle);
    rows.push({
      id: t.id,
      owner: t.ownerPubkey,
      eventId: t.eventId,
      marketId: t.marketId,
      isYes,
      league: e.subcategory,
      game: cleanTitle(e.subcategory, e.metadata.title),
      pick: isYes ? side : `not ${side}`,
      amountUsd: usd(t.amountUsd),
      price: usd(t.priceUsd),
      at: t.timestamp,
      share: `/s/${t.eventId}:${t.marketId}${isYes ? "" : ".n"}?w=${t.ownerPubkey}`,
    });
    if (rows.length >= limit) break;
  }
  return { rows, liveGames: events.size, now, unavailable: false };
}

export function ago(unix: number, now: number): string {
  const s = Math.max(0, Math.round(now - unix));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  return `${Math.round(s / 3600)}h`;
}
