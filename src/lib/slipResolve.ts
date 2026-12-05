import "server-only";
import { jupGet } from "./jup";
import { decodeSlip, type SharedLeg, type SlipRef } from "./share";
import { usd } from "./money";
import { shortName } from "./leagues";
import type { Market, PredictionEvent } from "./types";

/** Fill in a slip's legs from Jupiter: event, side, colours, the price now. Null if any leg is unknown. */
export async function resolveSlip(code: string): Promise<SharedLeg[] | null> {
  const refs = decodeSlip(code);
  if (!refs) return null;
  const eventIds = [...new Set(refs.map((r) => r.eventId))];
  const events = new Map<string, PredictionEvent>();
  for (const id of eventIds) {
    const r = await jupGet(`/events/${id}`, 30_000);
    if (r.status !== 200 || !r.body || typeof r.body !== "object") return null;
    const body = r.body as { data?: PredictionEvent } & PredictionEvent;
    events.set(id, body.data ?? body);
  }
  const out: SharedLeg[] = [];
  for (const ref of refs) {
    const e = events.get(ref.eventId);
    const m = e?.markets?.find((x) => x.marketId === ref.marketId);
    if (!e || !m) return null;
    out.push(legFrom(e, m, ref));
  }
  return out;
}

function legFrom(e: PredictionEvent, m: Market, ref: SlipRef): SharedLeg {
  const yes = usd(m.pricing.buyYesPriceUsd);
  const price = ref.isYes ? yes : usd(m.pricing.buyNoPriceUsd);
  const moneylines = (e.markets ?? []).filter((x) => x.sportsMarketType === "moneyline" && !/^draw$/i.test(x.title));
  const other = moneylines.length === 2 ? moneylines.find((x) => x.marketId !== m.marketId) ?? null : null;
  return {
    ...ref,
    league: e.subcategory,
    eventTitle: e.metadata.title,
    side: shortName(m.team?.name ?? m.title),
    abbr: m.team?.abbreviation?.toUpperCase() ?? null,
    color: m.team?.color ?? null,
    imageUrl: m.team?.imageUrl ?? m.imageUrl ?? null,
    price,
    isLive: e.isLive,
    beginAt: e.beginAt ? Number(e.beginAt) : null,
    fade:
      ref.isYes && other
        ? { eventId: e.eventId, marketId: other.marketId, isYes: true, side: shortName(other.team?.name ?? other.title), color: other.team?.color ?? null }
        : ref.isYes
          ? null
          : { ...ref, isYes: true, side: shortName(m.team?.name ?? m.title), color: m.team?.color ?? null },
    status: m.result ? "resolved" : m.status,
    result: m.result,
  };
}
