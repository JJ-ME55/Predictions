import type { NextRequest } from "next/server";
import { isId, isPubkey, jupSend, respond } from "@/lib/jup";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

/**
 * Quote and build a combo (parlay) order. Jupiter's combo endpoints are not in its
 * public docs but behave like the single-order ones: the response carries a quote
 * (payout if every leg wins, expiry) and one unsigned USDC funding transaction.
 * Nothing moves until the wallet signs it.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as
    | { ownerPubkey?: string; usd?: number; legs?: { marketId?: string; side?: string }[] }
    | null;
  if (!b || !isPubkey(b.ownerPubkey ?? null)) return Response.json({ message: "ownerPubkey required" }, { status: 400 });
  const usd = Number(b.usd);
  if (!Number.isFinite(usd) || usd < 5 || usd > 10_000) return Response.json({ message: "usd must be between 5 and 10000" }, { status: 400 });
  const legs = (b.legs ?? []).map((l) => ({ marketId: l.marketId ?? "", side: l.side === "no" ? "no" : "yes" }));
  if (legs.length < 2 || legs.length > 10 || !legs.every((l) => isId(l.marketId))) {
    return Response.json({ message: "2 to 10 legs with valid marketIds required" }, { status: 400 });
  }
  if (new Set(legs.map((l) => l.marketId)).size !== legs.length) {
    return Response.json({ message: "each leg must be a different market" }, { status: 400 });
  }
  return respond(
    await jupSend("/combos/orders", "POST", {
      ownerPubkey: b.ownerPubkey,
      depositMint: USDC,
      depositAmount: String(Math.round(usd * 1_000_000)),
      legs,
    }),
  );
}
