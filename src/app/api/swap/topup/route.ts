import type { NextRequest } from "next/server";
import { isPubkey } from "@/lib/jup";
import { REFERRAL_ACCOUNT, solPriceUsd, swapOrder } from "@/lib/swap";

// Build an unsigned SOL -> USDC swap sized to land at least `usd` USDC.
// Swap V2 is exact-in only, so we size the SOL side from the live price with a small
// cushion for slippage and fees. Nothing moves until the wallet signs.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { ownerPubkey?: string; usd?: number } | null;
  if (!b || !isPubkey(b.ownerPubkey ?? null)) return Response.json({ message: "ownerPubkey required" }, { status: 400 });
  const usd = Number(b.usd);
  if (!Number.isFinite(usd) || usd < 1 || usd > 10_000) return Response.json({ message: "usd must be between 1 and 10000" }, { status: 400 });

  let price: number;
  try {
    price = await solPriceUsd();
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 502 });
  }
  const cushion = 1.03; // slippage + Jupiter fee + our referral fee, all taken from the SOL side
  const lamports = BigInt(Math.ceil(((usd * cushion) / price) * 1_000_000_000));

  const { status, body } = await swapOrder(b.ownerPubkey!, lamports);
  if (status >= 400 || body.error || body.errorMessage || !body.transaction || !body.requestId) {
    const msg = body.errorMessage ?? body.error ?? `Swap quote failed (HTTP ${status})`;
    return Response.json({ message: /insufficient/i.test(String(msg)) ? "Not enough SOL in the wallet for this swap." : msg }, { status: status >= 400 ? status : 502 });
  }
  return Response.json(
    {
      transaction: body.transaction,
      requestId: body.requestId,
      inLamports: body.inAmount,
      outUsdc: body.outAmount,
      solPriceUsd: price,
      feeBps: body.feeBps ?? null,
      // True only when Jupiter actually attached our referral fee (token account must exist for the fee mint).
      referralApplied: !!REFERRAL_ACCOUNT && body.referralAccount === REFERRAL_ACCOUNT && (body.feeBps ?? 0) >= 50,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
