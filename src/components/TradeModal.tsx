"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { getServerTrade, getTrade, openTrade, subscribeTrade } from "@/lib/tradeStore";
import { useTrade } from "@/hooks/useTrade";
import { TradeDialog } from "@/components/TradeDialog";

export function TradeModal() {
  const req = useSyncExternalStore(subscribeTrade, getTrade, getServerTrade);
  const { publicKey } = useWallet();
  const t = useTrade();
  const [amount, setAmount] = useState("10");
  const me = publicKey?.toBase58() ?? null;
  const balances = useQuery({
    queryKey: ["balances", me],
    queryFn: async () => (await fetch(`/api/balances?owner=${me}`)).json() as Promise<{ usdc: number; jupusd: number; sol: number }>,
    enabled: !!me && req?.kind === "buy",
    staleTime: 15_000,
  });

  // Every change of request discards whatever the previous one was doing.
  // Sells and claims build immediately; buys wait for an amount.
  useEffect(() => {
    t.reset();
    if (!req) return;
    if (req.kind === "sell") t.build("/api/trade/close", { ownerPubkey: req.position.ownerPubkey, positionPubkey: req.position.pubkey }, { marketId: req.position.marketId, isYes: req.position.isYes });
    if (req.kind === "claim") t.build("/api/trade/claim", { ownerPubkey: req.position.ownerPubkey, positionPubkey: req.position.pubkey });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req]);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") openTrade(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req]);

  if (!req) return null;
  const close = () => openTrade(null);
  const rebuild = () => {
    if (req.kind === "sell") t.build("/api/trade/close", { ownerPubkey: req.position.ownerPubkey, positionPubkey: req.position.pubkey }, { marketId: req.position.marketId, isYes: req.position.isYes });
    else if (req.kind === "claim") t.build("/api/trade/claim", { ownerPubkey: req.position.ownerPubkey, positionPubkey: req.position.pubkey });
    else if (me) t.build("/api/trade/order", { ownerPubkey: me, marketId: req.marketId, isYes: req.isYes, usd: Number(amount) }, { marketId: req.marketId, isYes: req.isYes });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={close}>
      <TradeDialog
        req={req}
        me={me}
        step={t.step}
        built={t.built}
        fill={t.fill}
        signature={t.signature}
        elapsedMs={t.elapsedMs}
        error={t.error}
        signed={t.signed}
        amount={amount}
        balances={balances.data ?? null}
        onAmount={setAmount}
        onQuote={rebuild}
        onRetry={rebuild}
        onSign={t.signAndSend}
        onClose={close}
      />
    </div>
  );
}
