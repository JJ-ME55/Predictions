// Chaos mode: pure logic for the swipe feed. One card per game, built from the
// game's moneyline markets. Swipe left = first side, right = second side.
import type { GameScore, Market, PredictionEvent } from "./types";
import { usd } from "./money";

/** Leagues the feed shows by default; everything else is behind "all sports". */
export const FEED_LEAGUES = ["nba", "epl", "ucl", "nfl", "nhl"] as const;
export type FeedLeague = (typeof FEED_LEAGUES)[number];

export const LEAGUE_META: Record<FeedLeague, { name: string; logo: string; sport: string }> = {
  nba: { name: "NBA", logo: "/leagues/nba.png", sport: "Basketball" },
  epl: { name: "Premier League", logo: "/leagues/epl.png", sport: "Football" },
  ucl: { name: "Champions League", logo: "/leagues/ucl.png", sport: "Football" },
  nfl: { name: "NFL", logo: "/leagues/nfl.png", sport: "American football" },
  nhl: { name: "NHL", logo: "/leagues/nhl.png", sport: "Ice hockey" },
};

export function leagueMeta(id: string): { name: string; logo: string | null; sport: string | null } {
  return (LEAGUE_META as Record<string, { name: string; logo: string; sport: string }>)[id] ?? { name: id.toUpperCase(), logo: null, sport: null };
}

export const STAKES = [5, 10, 25] as const;
export type Stake = (typeof STAKES)[number];
export const DEFAULT_CAP = 50;

export interface Side {
  marketId: string;
  name: string;
  abbr: string | null;
  color: string | null;
  imageUrl: string | null;
  /** Buy YES price in dollars, 0..1. */
  price: number;
  /** Contracts `stake` dollars buys at `price`, before fees. */
  contractsFor(stake: number): number;
  /** What `stake` dollars pays if this side wins. */
  payoutFor(stake: number): number;
}

export interface Card {
  eventId: string;
  league: string;
  title: string;
  isLive: boolean;
  beginAt: number | null;
  /** When the market closes, seconds. Used to sort: ending soonest first. */
  closeAt: number | null;
  volumeUsd: number;
  left: Side;
  right: Side;
  /** Soccer: a third moneyline outcome. Tapped, not swiped. */
  draw: Side | null;
}

function side(m: Market): Side {
  const price = usd(m.pricing.buyYesPriceUsd);
  return {
    marketId: m.marketId,
    name: m.team?.name ?? m.title,
    abbr: m.team?.abbreviation?.toUpperCase() ?? null,
    color: m.team?.color ?? null,
    imageUrl: m.team?.imageUrl ?? null,
    price,
    contractsFor: (stake) => (price > 0 ? stake / price : 0),
    payoutFor: (stake) => (price > 0 ? stake / price : 0),
  };
}

/** A price this close to 0 or 1 means the market is effectively decided: not swipeable. */
export function isTradeable(m: Market): boolean {
  const p = usd(m.pricing.buyYesPriceUsd);
  return m.status === "open" && p >= 0.02 && p <= 0.98;
}

function parseClose(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v > 1e11 ? Math.floor(v / 1000) : v;
  const n = Number(v);
  if (Number.isFinite(n)) return n > 1e11 ? Math.floor(n / 1000) : n;
  const t = Date.parse(v);
  return Number.isFinite(t) ? Math.floor(t / 1000) : null;
}

/** Build a card from one event, or null if it has no two-sided moneyline worth swiping. */
export function cardFor(e: PredictionEvent): Card | null {
  const ml = (e.markets ?? []).filter((m) => m.sportsMarketType === "moneyline" && m.status === "open");
  if (ml.length < 2) return null;
  const draw = ml.find((m) => /^draw$/i.test(m.title)) ?? null;
  const teams = ml.filter((m) => m !== draw);
  if (teams.length !== 2) return null;
  // Keep the event's own outcome order (home/away as Jupiter lists them).
  const order = teams[0].outcomes ?? [];
  teams.sort((a, b) => order.indexOf(a.title) - order.indexOf(b.title));
  if (!teams.every(isTradeable)) return null;
  return {
    eventId: e.eventId,
    league: e.subcategory,
    title: e.metadata.title,
    isLive: e.isLive,
    beginAt: e.beginAt ? Number(e.beginAt) : null,
    closeAt: parseClose(e.metadata.closeTime) ?? teams[0].closeTime ?? null,
    volumeUsd: usd(e.volumeUsd),
    left: side(teams[0]),
    right: side(teams[1]),
    draw: draw && isTradeable(draw) ? side(draw) : null,
  };
}

/**
 * Order the deck by what ends first: live games ahead of upcoming, then by close time,
 * then kickoff. `leagues` empty = every sport. Events already swiped are dropped.
 */
export function buildDeck(events: PredictionEvent[], opts: { leagues: readonly string[]; skip: Set<string> }): Card[] {
  const seen = new Set<string>();
  const cards: Card[] = [];
  for (const e of events) {
    if (seen.has(e.eventId) || opts.skip.has(e.eventId)) continue;
    if (opts.leagues.length > 0 && !opts.leagues.includes(e.subcategory)) continue;
    const c = cardFor(e);
    if (!c) continue;
    seen.add(e.eventId);
    cards.push(c);
  }
  cards.sort((a, b) => {
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    const end = (a.closeAt ?? Infinity) - (b.closeAt ?? Infinity);
    if (end !== 0) return end;
    return (a.beginAt ?? Infinity) - (b.beginAt ?? Infinity);
  });
  return cards;
}

/** One swipe, whether it hit Jupiter or the demo ledger. */
export interface Pick {
  id: string;
  at: number;
  eventId: string;
  marketId: string;
  league: string;
  title: string;
  side: string;
  stake: number;
  /** Price at the moment of the swipe, dollars. */
  price: number;
  contracts: number;
  payout: number;
  mode: "demo" | "live";
  /** Live only: order lifecycle. */
  status?: "building" | "signing" | "submitting" | "confirming" | "filled" | "failed";
  signature?: string | null;
  error?: string | null;
}

export function makePick(card: Card, s: Side, stake: number, mode: Pick["mode"]): Pick {
  return {
    id: `${card.eventId}:${s.marketId}:${Date.now()}`,
    at: Date.now(),
    eventId: card.eventId,
    marketId: s.marketId,
    league: card.league,
    title: card.title,
    side: s.name,
    stake,
    price: s.price,
    contracts: s.contractsFor(stake),
    payout: s.payoutFor(stake),
    mode,
  };
}

export interface SessionTotals {
  picks: number;
  spent: number;
  /** Mark value of every open pick at current prices (demo) or last known price. */
  value: number;
  pnl: number;
  ifAllWin: number;
}

/**
 * Current prices by marketId let demo picks move with the market.
 * Failed live orders cost nothing.
 */
export function sessionTotals(picks: Pick[], prices: Map<string, number>): SessionTotals {
  let spent = 0;
  let value = 0;
  let ifAllWin = 0;
  let n = 0;
  for (const p of picks) {
    if (p.status === "failed") continue;
    n++;
    spent += p.stake;
    const px = prices.get(p.marketId) ?? p.price;
    value += p.contracts * px;
    ifAllWin += p.payout;
  }
  return { picks: n, spent, value, pnl: value - spent, ifAllWin };
}

/** Score line for a card, "AWAY 12 – 15 HOME" style string Jupiter gives, or kickoff text. */
export function kickoffLabel(beginAt: number | null, now = Date.now()): string {
  if (beginAt == null) return "";
  const diff = beginAt - now / 1000;
  if (diff <= 0) return "starting";
  if (diff < 3600) return `in ${Math.max(1, Math.floor(diff / 60))}m`;
  if (diff < 86400) return `in ${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
  return new Date(beginAt * 1000).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

export function scoreFor(card: Card, scores: Record<string, GameScore>): GameScore | null {
  return scores[card.eventId] ?? null;
}

/**
 * Natural "when" for the sentence: "tonight at 7:30pm", "tomorrow at 8pm", "Sat at 3pm".
 * Kickoff within the hour reads "in 25 min" since that is what a fan wants then.
 */
export function whenLabel(beginAt: number | null, now = new Date()): string {
  if (beginAt == null) return "soon";
  const d = new Date(beginAt * 1000);
  const diffMin = Math.round((d.getTime() - now.getTime()) / 60_000);
  if (diffMin <= 0) return "now";
  if (diffMin < 60) return `in ${diffMin} min`;
  const h = d.getHours();
  const m = d.getMinutes();
  const mm = m ? ":" + String(m).padStart(2, "0") : "";
  const time = h === 0 && !m ? "midnight" : `${((h + 11) % 12) + 1}${mm}${h < 12 ? "am" : "pm"}`;
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  if (sameDay) return `${h >= 17 ? "tonight" : "today"} at ${time}`;
  // A US tip-off after midnight UK time is still "tonight" to someone staying up for it.
  if (isTomorrow && h < 5 && now.getHours() >= 12) return `tonight at ${time}`;
  if (isTomorrow) return `tomorrow at ${time}`;
  if (diffMin < 6 * 24 * 60) return `${d.toLocaleDateString(undefined, { weekday: "short" })} at ${time}`;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })} at ${time}`;
}

// Transparent team crests for the US leagues. Polymarket's images for these are
// wordmarks on a coloured box, which look wrong behind the sentence.
const ESPN_ALIAS: Record<string, Record<string, string>> = {
  nba: { uta: "utah", nop: "no" },
  nhl: { cal: "cgy", las: "vgk", lak: "la", mon: "mtl" },
};

/** Best crest URL for a side: ESPN for NBA/NFL/NHL (transparent), else the market's own image. */
export function crestUrl(league: string, abbr: string | null, fallback: string | null): string | null {
  if (abbr && (league === "nba" || league === "nfl" || league === "nhl")) {
    const a = abbr.toLowerCase();
    return `https://a.espncdn.com/i/teamlogos/${league}/500/${ESPN_ALIAS[league]?.[a] ?? a}.png`;
  }
  return fallback;
}

/** Kalshi-style multiplier for a buy price in dollars: 0.41 -> "2.4x". */
export function mult(price: number): string {
  if (!(price > 0)) return "—";
  const m = 1 / price;
  return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)}x`;
}

// ---------------------------------------------------------------------------
// Combo slip: several picks that only pay if every leg wins.

export interface SlipLeg {
  marketId: string;
  eventId: string;
  title: string;
  side: string;
  abbr: string | null;
  color: string | null;
  /** Buy price in dollars at the time the leg was added. */
  price: number;
  league: string;
}

export const MAX_LEGS = 10;

export function legFrom(card: Card, s: Side): SlipLeg {
  return { marketId: s.marketId, eventId: card.eventId, title: card.title, side: s.name, abbr: s.abbr, color: s.color, price: s.price, league: card.league };
}

/** Add a leg; a second pick on the same game replaces the first. Caps at MAX_LEGS. */
export function addLeg(slip: SlipLeg[], leg: SlipLeg): SlipLeg[] {
  const rest = slip.filter((l) => l.eventId !== leg.eventId);
  if (rest.length >= MAX_LEGS) return slip;
  return [...rest, leg];
}

/**
 * Rough payout if every leg wins, before Jupiter's own pricing: stake divided by the
 * product of the leg prices. The real number comes from the quote.
 */
export function estimateCombo(slip: SlipLeg[], stake: number): number {
  if (slip.length === 0) return 0;
  return slip.reduce((v, l) => (l.price > 0 ? v / l.price : 0), stake);
}

/** A placed (or demo) combo, kept in the session. */
export interface ComboRecord {
  id: string;
  at: number;
  legs: SlipLeg[];
  stake: number;
  /** Quoted payout if all legs win (estimate for demo). */
  payout: number;
  mode: "demo" | "live";
  status?: "quoting" | "signing" | "submitting" | "placed" | "failed";
  signature?: string | null;
  error?: string | null;
  orderId?: string | null;
}
