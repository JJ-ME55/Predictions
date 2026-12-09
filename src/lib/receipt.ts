// A share receipt: proof that the wallet behind a shared pick really holds that position.
// Two independent checks, neither trusted alone:
//   1. Jupiter's positions index says the wallet holds a position on that market and side.
//   2. The fill signature (carried in the link by the client that signed it) is a confirmed,
//      successful transaction on an RPC, signed by that wallet.
// A signature on its own never produces a verified badge.
import "server-only";
import { isPubkey, jupGet } from "./jup";
import type { SlipRef } from "./share";
import type { Position } from "./types";

const RPC = process.env.SOLANA_RPC || process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";
const SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;
export const isSignature = (s: string | null | undefined): s is string => !!s && SIG_RE.test(s);

export type TxState = "ok" | "failed" | "pending" | "other-signer" | "unavailable";
/**
 * verified: Jupiter's index holds the position. settled: the market has resolved, Jupiter has closed
 * the position (resolved positions leave the index and the account is closed on-chain), but the
 * fill transaction in the link is confirmed and signed by this wallet. no-position: neither.
 */
export type ReceiptState = "verified" | "settled" | "no-position" | "unavailable";

export interface Receipt {
  owner: string;
  /** Jupiter's index holds a matching position for this wallet. */
  state: ReceiptState;
  position: Position | null;
  /** The fill transaction, when the link carried one. `recent`: confirmed in the last 15 minutes. */
  tx: { signature: string; state: TxState; recent: boolean } | null;
}

/** Every position Jupiter indexes for a wallet, pages merged. Undefined when the index could not be read. */
export async function positionsFor(owner: string): Promise<Position[] | undefined> {
  if (!isPubkey(owner)) return [];
  const all: Position[] = [];
  for (let start = 0; start < 300; start += 50) {
    const e = await jupGet(`/positions?ownerPubkey=${owner}&start=${start}&end=${start + 50}`, 10_000);
    if (e.status !== 200) return undefined;
    const body = e.body as { data?: Position[]; pagination?: { hasNext?: boolean } };
    all.push(...(body.data ?? []));
    if (!body.pagination?.hasNext) break;
  }
  return all;
}

export function matchPosition(positions: readonly Position[], ref: SlipRef): Position | null {
  return positions.find((p) => p.marketId === ref.marketId && p.isYes === ref.isYes) ?? null;
}

interface RpcTx {
  blockTime?: number | null;
  meta: { err: unknown } | null;
  transaction: {
    message: {
      accountKeys: (string | { pubkey: string; signer?: boolean })[];
      header?: { numRequiredSignatures: number };
      instructions?: { program?: string; parsed?: unknown }[];
    };
  };
}

export interface TxCheck {
  state: TxState;
  /** Unix seconds of the block, when the transaction is on-chain. */
  blockTime: number | null;
  /** The transaction's memo, when it carries one (Jupiter tags combo funding this way). */
  memo: string | null;
}

/** Confirmed on an RPC, succeeded, and signed by the wallet. */
export async function checkTx(signature: string, owner: string): Promise<TxCheck> {
  const t = (state: TxState, blockTime: number | null = null, memo: string | null = null): TxCheck => ({ state, blockTime, memo });
  try {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: [signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return t("unavailable");
    const j = (await res.json()) as { result: RpcTx | null; error?: unknown };
    if (j.error) return t("unavailable");
    if (!j.result) return t("pending");
    const bt = j.result.blockTime ?? null;
    if (j.result.meta?.err) return t("failed", bt);
    const msg = j.result.transaction.message;
    // jsonParsed flags each signer; the json encoding orders signers first and counts them in the header.
    const flagged = msg.accountKeys.some((k) => typeof k !== "string" && typeof k.signer === "boolean");
    const n = msg.header?.numRequiredSignatures ?? 1;
    const signers = flagged
      ? msg.accountKeys.filter((k) => typeof k !== "string" && k.signer).map((k) => (typeof k === "string" ? k : k.pubkey))
      : msg.accountKeys.slice(0, n).map((k) => (typeof k === "string" ? k : k.pubkey));
    const memo = (msg.instructions ?? []).find((i) => i.program === "spl-memo" && typeof i.parsed === "string")?.parsed as string | undefined;
    return t(signers.includes(owner) ? "ok" : "other-signer", bt, memo ?? null);
  } catch {
    return t("unavailable");
  }
}

const RECENT_S = 15 * 60;

export async function buildReceipt(owner: string, ref: SlipRef, signature: string | null, resolved = false): Promise<Receipt | null> {
  if (!isPubkey(owner)) return null;
  const sig = isSignature(signature) ? signature : null;
  const [positions, tx] = await Promise.all([positionsFor(owner), sig ? checkTx(sig, owner) : Promise.resolve(null)]);
  const position = positions ? matchPosition(positions, ref) : null;
  // A pending transaction has no block yet; it counts as recent, since the link was just made.
  const recent = tx ? tx.state === "pending" || (tx.blockTime !== null && Date.now() / 1000 - tx.blockTime < RECENT_S) : false;
  const settled = !position && resolved && tx?.state === "ok";
  return {
    owner,
    state: positions === undefined ? "unavailable" : position ? "verified" : settled ? "settled" : "no-position",
    position,
    tx: sig && tx ? { signature: sig, state: tx.state, recent } : null,
  };
}

export function shortKey(pk: string): string {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`;
}
