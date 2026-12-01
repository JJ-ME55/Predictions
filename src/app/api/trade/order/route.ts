import type { NextRequest } from "next/server";
import { isId, isPubkey, jupSend, respond } from "@/lib/jup";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

// Build an unsigned buy order. Nothing moves until the wallet signs the returned transaction.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as
    | { ownerPubkey?: string; marketId?: string; isYes?: boolean; usd?: number }
    | null;
  if (!b || !isPubkey(b.ownerPubkey ?? null) || !isId(b.marketId ?? null) || typeof b.isYes !== "boolean") {
    return Response.json({ message: "ownerPubkey, marketId, isYes required" }, { status: 400 });
  }
  const usd = Number(b.usd);
  if (!Number.isFinite(usd) || usd < 5 || usd > 100_000) {
    return Response.json({ message: "usd must be between 5 and 100000" }, { status: 400 });
  }
  return respond(
    await jupSend("/orders", "POST", {
      ownerPubkey: b.ownerPubkey,
      marketId: b.marketId,
      isYes: b.isYes,
      isBuy: true,
      depositAmount: String(Math.round(usd * 1_000_000)),
      depositMint: USDC,
    }),
  );
}
