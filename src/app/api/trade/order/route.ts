import type { NextRequest } from "next/server";
import { isId, isPubkey, jupSend } from "@/lib/jup";
import { dollarBalances, pickDeposit } from "@/lib/balances";

// Build an unsigned buy order. Nothing moves until the wallet signs the returned transaction.
// Pays with JupUSD when the wallet holds enough (sales and claims pay out in it), else USDC.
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

  const balances = await dollarBalances(b.ownerPubkey!);
  const deposit = pickDeposit(balances, usd);
  if (!deposit.covered) {
    const have = balances.usdc + balances.jupusd;
    return Response.json(
      {
        message: `This wallet holds $${have.toFixed(2)} in USDC and JupUSD. A $${usd.toFixed(2)} pick needs at least that much in one of them.`,
        balances,
        shortfall: true,
      },
      { status: 400 },
    );
  }

  const r = await jupSend("/orders", "POST", {
    ownerPubkey: b.ownerPubkey,
    marketId: b.marketId,
    isYes: b.isYes,
    isBuy: true,
    depositAmount: String(Math.round(usd * 1_000_000)),
    depositMint: deposit.mint,
  });
  const body = r.body && typeof r.body === "object" ? { ...(r.body as object), paidWith: deposit.symbol, balances } : r.body;
  return Response.json(body, { status: r.status, headers: { "cache-control": "no-store" } });
}
