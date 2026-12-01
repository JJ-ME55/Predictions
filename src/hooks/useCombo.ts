"use client";

import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import type { SlipLeg } from "@/lib/chaos";

export interface ComboQuote {
  id: string;
  status: string;
  quote: { quoteId: string; quoteExpiresAt: string; totalRequiredE6: string; netReceiveE6: string };
  transaction: string;
  requiredSigners?: string[];
  execution?: { endpoint: string; context: unknown };
}

export type ComboStep = "idle" | "quoting" | "quoted" | "signing" | "submitting" | "done" | "error";

interface State {
  step: ComboStep;
  quote: ComboQuote | null;
  signature: string | null;
  error: string | null;
}

const initial: State = { step: "idle", quote: null, signature: null, error: null };

const b64 = {
  decode: (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  encode: (u: Uint8Array) => btoa(String.fromCharCode(...u)),
};

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg: string = j?.message ?? j?.error ?? `HTTP ${r.status}`;
    throw new Error(/payment_rejected|Payment rejected/i.test(msg + (j?.code ?? "")) ? "Jupiter could not take the USDC from this wallet. Check it holds enough USDC for the stake." : msg);
  }
  return j as T;
}

/**
 * Quote → sign the USDC funding transaction → execute. One combo at a time.
 * The quote is only good for about a minute, so the sheet re-quotes on expiry.
 */
export function useCombo() {
  const { publicKey, signTransaction } = useWallet();
  const qc = useQueryClient();
  const [s, set] = useState<State>(initial);
  const seq = useRef(0);
  const me = publicKey?.toBase58() ?? null;

  const reset = useCallback(() => {
    seq.current += 1;
    set(initial);
  }, []);

  const getQuote = useCallback(
    async (legs: SlipLeg[], usd: number) => {
      if (!me) return;
      const mine = ++seq.current;
      set({ ...initial, step: "quoting" });
      try {
        const r = await post<{ data: ComboQuote }>("/api/combo/quote", {
          ownerPubkey: me,
          usd,
          legs: legs.map((l) => ({ marketId: l.marketId, side: "yes" })),
        });
        if (mine !== seq.current) return;
        if (!r.data?.transaction) throw new Error("No transaction returned");
        set({ ...initial, step: "quoted", quote: r.data });
      } catch (e) {
        if (mine !== seq.current) return;
        set({ ...initial, step: "error", error: (e as Error).message });
      }
    },
    [me],
  );

  const signAndPlace = useCallback(async () => {
    const q = s.quote;
    if (!q || !me || !signTransaction) return;
    if (q.requiredSigners && !q.requiredSigners.includes(me)) {
      set((p) => ({ ...p, step: "error", error: "This combo must be signed by the quoting wallet." }));
      return;
    }
    try {
      set((p) => ({ ...p, step: "signing" }));
      const tx = VersionedTransaction.deserialize(b64.decode(q.transaction));
      let signed: VersionedTransaction;
      try {
        signed = await signTransaction(tx);
      } catch (e) {
        const msg = (e as Error).message ?? String(e);
        throw new Error(/reject|denied|cancel/i.test(msg) ? "Signature rejected in wallet." : msg);
      }
      set((p) => ({ ...p, step: "submitting" }));
      const res = await post<{ status?: string; signature?: string | null; error?: string | null; data?: { status?: string; signature?: string } }>(
        "/api/combo/execute",
        { signedTransaction: b64.encode(signed.serialize()), context: q.execution?.context },
      );
      const sig = res.signature ?? res.data?.signature ?? null;
      const status = res.status ?? res.data?.status ?? "";
      if (res.error || /fail|reject/i.test(status)) throw new Error(res.error ?? `Combo ${status}`);
      set((p) => ({ ...p, step: "done", signature: sig }));
      qc.invalidateQueries({ queryKey: ["combos"] });
    } catch (e) {
      set((p) => ({ ...p, step: "error", error: (e as Error).message ?? String(e) }));
    }
  }, [s.quote, me, signTransaction, qc]);

  return { ...s, me, canTrade: !!me && !!signTransaction, getQuote, signAndPlace, reset };
}
