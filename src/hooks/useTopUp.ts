"use client";

import { useCallback, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useQueryClient } from "@tanstack/react-query";
import { VersionedTransaction } from "@solana/web3.js";
import { friendlySignError } from "@/lib/tradeErrors";

const b64 = {
  decode: (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  encode: (u: Uint8Array) => btoa(String.fromCharCode(...u)),
};

export type TopUpStep = "idle" | "quoting" | "signing" | "swapping" | "done" | "error";

type Quote = { transaction: string; requestId: string; inLamports: string; outUsdc: string; solPriceUsd: number; referralApplied: boolean };

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(String(j?.message ?? j?.error ?? `HTTP ${r.status}`));
  return j as T;
}

/**
 * One click: quote SOL -> USDC for the dollars needed, sign once, land it through
 * Jupiter's executor, then hand control back so the caller can rebuild the pick.
 */
export function useTopUp() {
  const { publicKey, signTransaction } = useWallet();
  const qc = useQueryClient();
  const [step, setStep] = useState<TopUpStep>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ signature: string; usdc: number; sol: number } | null>(null);

  const reset = useCallback(() => {
    setStep("idle");
    setError(null);
    setResult(null);
  }, []);

  const run = useCallback(
    async (usd: number): Promise<boolean> => {
      if (!publicKey || !signTransaction) {
        setError("Connect a wallet first.");
        setStep("error");
        return false;
      }
      setError(null);
      setResult(null);
      try {
        setStep("quoting");
        const q = await post<Quote>("/api/swap/topup", { ownerPubkey: publicKey.toBase58(), usd });
        setStep("signing");
        let signed: VersionedTransaction;
        try {
          signed = await signTransaction(VersionedTransaction.deserialize(b64.decode(q.transaction)));
        } catch (e) {
          throw new Error(friendlySignError((e as Error).message ?? String(e)));
        }
        setStep("swapping");
        const res = await post<{ status: string; signature?: string | null; error?: string | null; totalOutputAmount?: string; outputAmountResult?: string }>(
          "/api/swap/execute",
          { signedTransaction: b64.encode(signed.serialize()), requestId: q.requestId },
        );
        if (res.status !== "Success" || !res.signature) throw new Error(res.error ?? "Swap did not land");
        const out = Number(res.outputAmountResult ?? res.totalOutputAmount ?? q.outUsdc) / 1_000_000;
        setResult({ signature: res.signature, usdc: out, sol: Number(q.inLamports) / 1_000_000_000 });
        setStep("done");
        qc.invalidateQueries({ queryKey: ["balances"] });
        return true;
      } catch (e) {
        setError((e as Error).message ?? String(e));
        setStep("error");
        return false;
      }
    },
    [publicKey, signTransaction, qc],
  );

  return { step, error, result, run, reset };
}
