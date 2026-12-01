import { jupGet } from "@/lib/jup";

// Wallets that traded a live sports game in the last few minutes, for the demo picker.
interface Trade {
  ownerPubkey: string;
  eventId: string;
  eventTitle: string;
  timestamp: number;
  action: "buy" | "sell" | string;
}

export async function GET() {
  const [live, trades] = await Promise.all([
    jupGet("/events?category=sports&filter=live&start=0&end=40", 45_000),
    jupGet("/trades?start=0&end=100", 30_000),
  ]);
  if (live.status !== 200 || trades.status !== 200) return Response.json({ data: [] });
  const liveIds = new Set(((live.body as { data?: { eventId: string }[] }).data ?? []).map((e) => e.eventId));
  const seen = new Map<string, { ownerPubkey: string; eventTitle: string; trades: number }>();
  for (const t of (trades.body as { data?: Trade[] }).data ?? []) {
    // A sell may have closed the position, so only buys count as "holding a live game".
    if (!liveIds.has(t.eventId) || t.action !== "buy") continue;
    const cur = seen.get(t.ownerPubkey);
    if (cur) cur.trades += 1;
    else seen.set(t.ownerPubkey, { ownerPubkey: t.ownerPubkey, eventTitle: t.eventTitle, trades: 1 });
  }
  const data = [...seen.values()].sort((a, b) => b.trades - a.trades).slice(0, 5);
  return Response.json({ data }, { headers: { "cache-control": "no-store" } });
}
