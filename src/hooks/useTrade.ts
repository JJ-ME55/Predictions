"use client";

import { useCallback, useRef, useState } from "react";
import { friendlyApiError, friendlySignError } from "@/lib/tradeErrors";
import { useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";

export interface OrderPreview {
  orderPubkey: string;
  isBuy: boolean;
  isYes: boolean;
  contractsDecimal: string;
  newContractsDecimal: string;
  maxBuyPriceUsd: string | null;
  minSellPriceUsd: string | null;
  orderCostUsd: string;
  payoutUsd: string;
  newPayoutUsd: string;
  estimatedTotalFeeUsd: string;
  maxSlippageBps: number;
}

export interface BuiltTx {
  transaction: string;
  txMeta: { blockhash: string; lastValidBlockHeight: number };
  requiredSigners?: string[];
  execution?: { endpoint: string; context: unknown };
  order?: OrderPreview;
  position?: { payoutAmountUsd?: string };
  message?: string;
  paidWith?: "JupUSD" | "USDC";
}

export type TradeStep = "idle" | "building" | "review" | "signing" | "submitting" | "confirming" | "done" | "error";

/** The position an order will change: how the fill is detected once Jupiter's order account is gone. */
export interface Watch {
  marketId: string;
  isYes: boolean;
  /** Contracts held before the order, as a decimal string; "0" when none. */
  prior: string;
}

interface State {
  step: TradeStep;
  built: BuiltTx | null;
  watch: Watch | null;
  signature: string | null;
  fill: string | null; // created | partiallyfilled | filled | failed
  error: string | null;
  signed: boolean; // once true, this built tx must never be signed again
  /** Wallet approval to a filled (or failed) order, in milliseconds. */
  elapsedMs: number | null;
}

const initial: State = { step: "idle", built: null, watch: null, signature: null, fill: null, error: null, signed: false, elapsedMs: null };

type Pos = { marketId: string; isYes: boolean; contractsDecimal: string; claimed?: boolean };
async function heldContracts(owner: string, marketId: string, isYes: boolean): Promise<string | null> {
  try {
    const r = await fetch(`/api/positions?owner=${owner}&fresh=1`, { cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { data?: Pos[] };
    const p = (j.data ?? []).find((x) => x.marketId === marketId && x.isYes === isYes && !x.claimed);
    return p ? p.contractsDecimal : "0";
  } catch {
    return null;
  }
}

/** One line per order in the server log: how long the fill took and how it ended. Never blocks the flow. */
function logFill(body: Record<string, unknown>) {
  fetch("/api/fill", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => undefined);
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(friendlyApiError(String(j?.message ?? j?.error ?? `HTTP ${r.status}`)));
  return j as T;
}

const b64 = {
  decode: (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  encode: (u: Uint8Array) => btoa(String.fromCharCode(...u)),
};

/**
 * Build → review → sign in wallet → submit via Jupiter executor → poll fill.
 * The connected wallet must be the position/order owner; the API rejects anything else at sign time.
 */
export function useTrade() {
  const { publicKey, signTransaction } = useWallet();
  const qc = useQueryClient();
  const [s, set] = useState<State>(initial);
  const cancelled = useRef(false);
  // Every build or reset bumps this; a build result only lands if it is still the latest.
  const seq = useRef(0);

  const reset = useCallback(() => {
    cancelled.current = true;
    seq.current += 1;
    set(initial);
  }, []);

  const build = useCallback(async (url: string, body: unknown, watch?: { marketId: string; isYes: boolean }) => {
    cancelled.current = false;
    const mine = ++seq.current;
    set({ ...initial, step: "building" });
    try {
      // Snapshot what the wallet holds on that market now, so the fill shows as a change.
      const me = publicKey?.toBase58();
      const [built, prior] = await Promise.all([post<BuiltTx>(url, body), watch && me ? heldContracts(me, watch.marketId, watch.isYes) : Promise.resolve(null)]);
      if (mine !== seq.current) return; // dialog changed while the quote was in flight
      if (!built.transaction) throw new Error(built.message ?? "No transaction returned (already settled?)");
      set({ ...initial, step: "review", built, watch: watch ? { ...watch, prior: prior ?? "0" } : null });
    } catch (e) {
      if (mine !== seq.current) return;
      set({ ...initial, step: "error", error: (e as Error).message });
    }
  }, [publicKey]);

  const signAndSend = useCallback(async () => {
    const built = s.built;
    if (s.signed) {
      set((p) => ({ ...p, step: "error", error: "This order was already signed. Check your wallet history before placing it again." }));
      return;
    }
    if (!built || !publicKey || !signTransaction) {
      set((p) => ({ ...p, step: "error", error: "Connect the owning wallet to sign." }));
      return;
    }
    const me = publicKey.toBase58();
    if (built.requiredSigners && !built.requiredSigners.includes(me)) {
      set((p) => ({ ...p, step: "error", error: `This transaction must be signed by ${built.requiredSigners!.join(", ")}` }));
      return;
    }
    try {
      set((p) => ({ ...p, step: "signing" }));
      const tx = VersionedTransaction.deserialize(b64.decode(built.transaction));
      const signed = await signTransaction(tx);
      const signedAt = Date.now();
      set((p) => ({ ...p, step: "submitting", signed: true }));
      const res = await post<{ status: string; signature: string | null; error: string | null }>("/api/trade/execute", {
        signedTransaction: b64.encode(signed.serialize()),
        context: built.execution?.context,
      });
      if (res.status !== "Success" || !res.signature) throw new Error(res.error ?? "Execution failed");
      set((p) => ({ ...p, step: "confirming", signature: res.signature }));

      // Claims have no order account to poll; they are done once executed.
      const orderPubkey = built.order?.orderPubkey;
      if (!orderPubkey) {
        set((p) => ({ ...p, step: "done", fill: "filled", elapsedMs: Date.now() - signedAt }));
        logFill({ kind: "claim", ms: Date.now() - signedAt, signature: res.signature });
      } else {
        // Jupiter's order account disappears once the keeper fills it, so the status endpoint
        // alone can go quiet. The wallet's own position on that market is the other witness:
        // a buy grows it, a sell shrinks it.
        const deadline = Date.now() + 90_000;
        const watch = s.watch;
        let fill = "created";
        let tick = 0;
        while (Date.now() < deadline && !cancelled.current) {
          await new Promise((r) => setTimeout(r, tick === 0 ? 1500 : 2500));
          tick += 1;
          const r = await fetch(`/api/trade/status?order=${orderPubkey}`).catch(() => null);
          if (r?.ok) {
            const j = (await r.json()) as { status?: string };
            fill = j.status ?? fill;
            if (fill === "filled" || fill === "failed") break;
          }
          if (watch) {
            const now = await heldContracts(me, watch.marketId, watch.isYes);
            if (now !== null) {
              const was = Number(watch.prior) || 0;
              const held = Number(now) || 0;
              if (built.order?.isBuy ? held > was : held < was) {
                fill = "filled";
                break;
              }
            }
          }
        }
        const elapsedMs = Date.now() - signedAt;
        set((p) => ({ ...p, step: fill === "failed" ? "error" : "done", fill, error: fill === "failed" ? "Order could not be filled" : null, elapsedMs }));
        logFill({ kind: built.order?.isBuy ? "buy" : "sell", fill, ms: elapsedMs, signature: res.signature, order: orderPubkey, costUsd: built.order?.orderCostUsd ?? null });
      }
      qc.invalidateQueries({ queryKey: ["positions"] });
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      if (!/reject|denied|cancel|block/i.test(msg)) logFill({ kind: built.order ? (built.order.isBuy ? "buy" : "sell") : "claim", fill: "error", error: msg.slice(0, 200) });
      set((p) => {
        if (/reject|denied|cancel|block/i.test(msg)) return { ...p, step: "error", signed: false, error: friendlySignError(msg) };
        // Signed but not confirmed: the transaction may still land. Never offer a re-sign.
        const note = p.signed ? ". You already signed this order; check your wallet history or Solscan before trying again." : "";
        return { ...p, step: "error", error: msg.replace(/\.?$/, "") + note };
      });
    }
  }, [s.built, s.signed, s.watch, publicKey, signTransaction, qc]);

  return { ...s, build, signAndSend, reset, me: publicKey?.toBase58() ?? null };
}
