// Share links: a slip (one pick or a combo) encoded in a short path so anyone who taps
// it opens Evens with the same legs ready to go. Pure; safe on client and server.

export interface SlipRef {
  eventId: string;
  marketId: string;
  isYes: boolean;
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** "POLY-1342050:POLY-6871205-0,POLY-99:POLY-88-1.n" — one leg per comma, ".n" marks a NO. */
export function encodeSlip(legs: readonly SlipRef[]): string {
  return legs.map((l) => `${l.eventId}:${l.marketId}${l.isYes ? "" : ".n"}`).join(",");
}

export function decodeSlip(code: string): SlipRef[] | null {
  if (!code || code.length > 2000) return null;
  const out: SlipRef[] = [];
  for (const part of code.split(",")) {
    const m = /^([^:]+):([^.]+)(\.n)?$/.exec(part);
    if (!m || !ID.test(m[1]) || !ID.test(m[2])) return null;
    out.push({ eventId: m[1], marketId: m[2], isYes: !m[3] });
  }
  if (out.length === 0 || out.length > 10) return null;
  return out;
}

/** A resolved leg: what the share page and the card image need to draw it. */
export interface SharedLeg extends SlipRef {
  league: string;
  eventTitle: string;
  side: string;
  abbr: string | null;
  color: string | null;
  imageUrl: string | null;
  /** Buy price for this side now, dollars 0..1. */
  price: number;
  isLive: boolean;
  beginAt: number | null;
  /** The other moneyline side of the same game, when there is exactly one: the fade. */
  fade: (SlipRef & { side: string; color: string | null }) | null;
  status: "open" | "closed" | "resolved" | string;
  result: string | null;
}

export function sharePath(legs: readonly SlipRef[]): string {
  return `/s/${encodeSlip(legs)}`;
}

/** Combined multiplier of a slip: 1/price per leg. */
export function slipMult(legs: readonly { price: number }[]): number {
  return legs.reduce((m, l) => (l.price > 0 ? m / l.price : m), 1);
}

export function fmtMult(m: number): string {
  if (!(m > 0) || !Number.isFinite(m)) return "—";
  return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)}x`;
}

/** Headline for a slip: "Back Islanders at 61¢" or "3-leg combo · 6.2x". */
export function slipHeadline(legs: readonly SharedLeg[]): string {
  if (legs.length === 1) {
    const l = legs[0];
    return `${l.isYes ? "Back" : "Fade"} ${l.side} at ${Math.round(l.price * 100)}¢`;
  }
  return `${legs.length}-leg combo · ${fmtMult(slipMult(legs))}`;
}

/** What goes in the share sheet next to the link. */
export function shareText(legs: readonly SharedLeg[]): string {
  if (legs.length === 1) {
    const l = legs[0];
    return `I'm ${l.isYes ? "backing" : "fading"} ${l.side} at ${Math.round(l.price * 100)}¢ on Evens. Back me or fade me:`;
  }
  return `My ${legs.length}-leg combo on Evens pays ${fmtMult(slipMult(legs))}. Take it or fade it:`;
}
