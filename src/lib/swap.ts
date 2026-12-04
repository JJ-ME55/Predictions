// Server-only client for Jupiter Swap API V2 (api.jup.ag/swap/v2), used for the
// "pay with SOL" top-up: SOL in, USDC out, routed through Jupiter so the integrator
// fee lands in our referral account when one is configured.
import "server-only";

const SWAP_BASE = process.env.JUP_SWAP_BASE ?? "https://api.jup.ag/swap/v2";
const PRICE_BASE = process.env.JUP_PRICE_BASE ?? "https://api.jup.ag/price/v3";
const API_KEY = process.env.JUP_API_KEY || undefined;

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

// Referral account from referral.jup.ag (Ultra/Swap referral project). Fee is 50-255 bps.
// Without an account the swap still goes through; Jupiter just keeps its own platform fee.
export const REFERRAL_ACCOUNT = process.env.JUP_REFERRAL_ACCOUNT || undefined;
const REFERRAL_FEE_BPS = Math.min(255, Math.max(50, Number(process.env.JUP_REFERRAL_FEE_BPS ?? 100)));

const headers = () => ({ "content-type": "application/json", ...(API_KEY ? { "x-api-key": API_KEY } : {}) });

export async function solPriceUsd(): Promise<number> {
  const r = await fetch(`${PRICE_BASE}?ids=${SOL_MINT}`, { headers: headers(), cache: "no-store" });
  const j = (await r.json().catch(() => ({}))) as Record<string, { usdPrice?: number }>;
  const p = j?.[SOL_MINT]?.usdPrice;
  if (!p || !Number.isFinite(p)) throw new Error("SOL price unavailable");
  return p;
}

export type SwapOrder = {
  transaction?: string | null;
  requestId?: string;
  inAmount?: string;
  outAmount?: string;
  feeBps?: number;
  feeMint?: string;
  referralAccount?: string | null;
  platformFee?: { feeBps?: number };
  error?: string | null;
  errorMessage?: string | null;
};

/** Quote and build a SOL -> USDC swap for `lamports`, signed by `taker`. */
export async function swapOrder(taker: string, lamports: bigint): Promise<{ status: number; body: SwapOrder }> {
  const q = new URLSearchParams({ inputMint: SOL_MINT, outputMint: USDC_MINT, amount: lamports.toString(), taker });
  if (REFERRAL_ACCOUNT) {
    q.set("referralAccount", REFERRAL_ACCOUNT);
    q.set("referralFee", String(REFERRAL_FEE_BPS));
  }
  const r = await fetch(`${SWAP_BASE}/order?${q}`, { headers: headers(), cache: "no-store" });
  return { status: r.status, body: (await r.json().catch(() => ({ error: "bad json" }))) as SwapOrder };
}

export async function swapExecute(signedTransaction: string, requestId: string) {
  const r = await fetch(`${SWAP_BASE}/execute`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ signedTransaction, requestId }),
    cache: "no-store",
  });
  return { status: r.status, body: await r.json().catch(() => ({ error: "bad json" })) };
}
