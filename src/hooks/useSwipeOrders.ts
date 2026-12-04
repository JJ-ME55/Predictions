"use client";

import { useCallback } from "react";
import { friendlyApiError, friendlySignError } from "@/lib/tradeErrors";
import { useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import type { Card, Side } from "@/lib/chaos";
import { makePick } from "@/lib/chaos";
import { addPick, patchPick } from "@/lib/chaosStore";
import type { BuiltTx } from "./useTrade";

const b64 = {
  decode: (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  encode: (u: Uint8Array) => btoa(String.fromCharCode(...u)),
};

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(friendlyApiError(String(j?.message ?? j?.error ?? `HTTP ${r.status}`)));
  return j as T;
}

/**
 * Fire-and-forget buy orders for the swipe feed. Each swipe becomes a pick in the
 * session store immediately and then walks build → sign → execute → poll on its own,
 * updating the pick's status as it goes. Several can be in flight at once; the wallet
 * queues its own signing prompts.
 */
export function useSwipeOrders() {
  const { publicKey, signTransaction } = useWallet();
  const qc = useQueryClient();
  const me = publicKey?.toBase58() ?? null;
  const canTrade = !!me && !!signTransaction;

  const place = useCallback(
    (card: Card, side: Side, stake: number) => {
      if (!me || !signTransaction) return;
      const pick = { ...makePick(card, side, stake, "live" as const), status: "building" as const };
      addPick(pick);
      const fail = (error: string) => patchPick(pick.id, { status: "failed", error });

      (async () => {
        try {
          const built = await post<BuiltTx>("/api/trade/order", { ownerPubkey: me, marketId: side.marketId, isYes: true, usd: stake });
          if (!built.transaction) throw new Error(built.message ?? "No transaction returned");
          if (built.requiredSigners && !built.requiredSigners.includes(me)) throw new Error("Wrong wallet for this order");
          if (built.order) {
            // Quote may differ slightly from the card; keep the real numbers.
            patchPick(pick.id, {
              status: "signing",
              contracts: Number(built.order.newContractsDecimal) || pick.contracts,
              payout: Number(built.order.newPayoutUsd) / 1e6 || pick.payout,
            });
          } else patchPick(pick.id, { status: "signing" });

          const tx = VersionedTransaction.deserialize(b64.decode(built.transaction));
          let signed: VersionedTransaction;
          try {
            signed = await signTransaction(tx);
          } catch (e) {
            const msg = (e as Error).message ?? String(e);
            throw new Error(friendlySignError(msg));
          }
          patchPick(pick.id, { status: "submitting" });
          const res = await post<{ status: string; signature: string | null; error: string | null }>("/api/trade/execute", {
            signedTransaction: b64.encode(signed.serialize()),
            context: built.execution?.context,
          });
          if (res.status !== "Success" || !res.signature) throw new Error(res.error ?? "Execution failed");
          patchPick(pick.id, { status: "confirming", signature: res.signature });

          const orderPubkey = built.order?.orderPubkey;
          let fill = "filled";
          if (orderPubkey) {
            const deadline = Date.now() + 90_000;
            fill = "created";
            while (Date.now() < deadline) {
              await new Promise((r) => setTimeout(r, 2500));
              const r = await fetch(`/api/trade/status?order=${orderPubkey}`);
              if (r.ok) {
                const j = (await r.json()) as { status?: string };
                fill = j.status ?? fill;
                if (fill === "filled" || fill === "failed") break;
              }
            }
          }
          if (fill === "failed") fail("Keeper could not fill the order");
          else patchPick(pick.id, { status: "filled" });
          qc.invalidateQueries({ queryKey: ["positions"] });
        } catch (e) {
          fail((e as Error).message ?? String(e));
        }
      })();
    },
    [me, signTransaction, qc],
  );

  return { place, canTrade, me };
}
