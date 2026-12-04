// Server-side token balances for the two dollars Jupiter Prediction accepts.
// Sales and claims pay out in JupUSD (Jupiter's dollar), so a wallet that has
// traded once usually holds JupUSD, not USDC. Buys should spend that first.
import "server-only";

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const JUPUSD_MINT = "JuprjznTrTSp2UFa3ZBUFgwdAmtZCq4MQCwysN55USD";

const RPC = process.env.SOLANA_RPC || process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";

export type DollarBalances = { usdc: number; jupusd: number; sol: number };

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  const j = (await r.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(j.error.message);
  return j.result as T;
}

async function tokenBalance(owner: string, mint: string): Promise<number> {
  type Res = { value: { account: { data: { parsed: { info: { tokenAmount: { uiAmount: number | null } } } } } }[] };
  const res = await rpc<Res>("getTokenAccountsByOwner", [owner, { mint }, { encoding: "jsonParsed" }]);
  return res.value.reduce((s, a) => s + (a.account.data.parsed.info.tokenAmount.uiAmount ?? 0), 0);
}

/** USDC, JupUSD and SOL held by `owner`. A failed lookup reads as zero rather than an error. */
export async function dollarBalances(owner: string): Promise<DollarBalances> {
  const [usdc, jupusd, lamports] = await Promise.all([
    tokenBalance(owner, USDC_MINT).catch(() => 0),
    tokenBalance(owner, JUPUSD_MINT).catch(() => 0),
    rpc<{ value: number }>("getBalance", [owner]).then((r) => r.value).catch(() => 0),
  ]);
  return { usdc, jupusd, sol: lamports / 1_000_000_000 };
}

/** Which dollar to spend on a buy of `usd`: JupUSD when it covers the order, else USDC. */
export function pickDeposit(b: DollarBalances, usd: number): { mint: string; symbol: "JupUSD" | "USDC"; covered: boolean } {
  if (b.jupusd >= usd) return { mint: JUPUSD_MINT, symbol: "JupUSD", covered: true };
  return { mint: USDC_MINT, symbol: "USDC", covered: b.usdc >= usd };
}
