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

interface State {
  step: TradeStep;
  built: BuiltTx | null;
  signature: string | null;
  fill: string | null; // created | partiallyfilled | filled | failed
  error: string | null;
  signed: boolean; // once true, this built tx must never be signed again
  /** Wallet approval to a filled (or failed) order, in milliseconds. */
  elapsedMs: number | null;
}

const initial: State = { step: "idle", built: null, signature: null, fill: null, error: null, signed: false, elapsedMs: null };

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

  const build = useCallback(async (url: string, body: unknown) => {
    cancelled.current = false;
    const mine = ++seq.current;
    set({ ...initial, step: "building" });
    try {
      const built = await post<BuiltTx>(url, body);
      if (mine !== seq.current) return; // dialog changed while the quote was in flight
      if (!built.transaction) throw new Error(built.message ?? "No transaction returned (already settled?)");
      set({ ...initial, step: "review", built });
    } catch (e) {
      if (mine !== seq.current) return;
      set({ ...initial, step: "error", error: (e as Error).message });
    }
  }, []);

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
        const deadline = Date.now() + 90_000;
        let fill = "created";
        while (Date.now() < deadline && !cancelled.current) {
          await new Promise((r) => setTimeout(r, 2500));
          const r = await fetch(`/api/trade/status?order=${orderPubkey}`);
          if (r.ok) {
            const j = (await r.json()) as { status?: string };
            fill = j.status ?? fill;
            if (fill === "filled" || fill === "failed") break;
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
  }, [s.built, s.signed, publicKey, signTransaction, qc]);

  return { ...s, build, signAndSend, reset, me: publicKey?.toBase58() ?? null };
}
