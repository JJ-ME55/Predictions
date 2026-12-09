// Pure helpers for the tape, kept apart from the server-only loader so they can be unit tested.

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
  /** Head to head: set when another wallet on the tape has filled on the same game. */
  vs: string | null;
}

/**
 * Two wallets on the same live game make a head to head. The newest fill is wallet A; wallet B is
 * the newest fill by a different wallet on the opposite side of the game, or failing that any other
 * wallet on it. Every row on that game links to the same pair.
 */
export function pairUp(rows: TapeRow[]): void {
  const byGame = new Map<string, TapeRow[]>();
  for (const r of rows) byGame.set(r.eventId, [...(byGame.get(r.eventId) ?? []), r]);
  for (const [eventId, game] of byGame) {
    const a = game[0];
    const others = game.filter((r) => r.owner !== a.owner);
    if (others.length === 0) continue;
    const sameMarket = (r: TapeRow) => r.marketId === a.marketId && r.isYes === a.isYes;
    const b = others.find((r) => !sameMarket(r)) ?? others[0];
    const vs = `/vs/${eventId}?${new URLSearchParams({ a: a.owner, b: b.owner })}`;
    for (const r of game) r.vs = vs;
  }
}

