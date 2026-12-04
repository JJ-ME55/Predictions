"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { getServerTrade, getTrade, openTrade, subscribeTrade, type TradeRequest } from "@/lib/tradeStore";
import { useTrade } from "@/hooks/useTrade";
import { cents, fmtUsd, usd } from "@/lib/money";
import { sideLabel } from "@/lib/gameday";
import { TopUpButton } from "@/components/TopUpButton";

function Line({ k, v, tone }: { k: string; v: string; tone?: "win" | "loss" | "dim" }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-dim">{k}</span>
      <span className={`num ${tone === "win" ? "text-win" : tone === "loss" ? "text-loss" : tone === "dim" ? "text-mute" : "text-fg"}`}>{v}</span>
    </div>
  );
}

function title(r: TradeRequest) {
  if (r.kind === "buy") return `Buy ${r.isYes ? "YES" : "NO"} · ${r.marketTitle}`;
  const { side, what } = sideLabel(r.position);
  return r.kind === "sell" ? `Sell ${side} · ${what}` : `Claim · ${what}`;
}

export function TradeModal() {
  const req = useSyncExternalStore(subscribeTrade, getTrade, getServerTrade);
  const { publicKey } = useWallet();
  const t = useTrade();
  const [amount, setAmount] = useState("10");

  const owner = req ? (req.kind === "buy" ? publicKey?.toBase58() ?? null : req.position.ownerPubkey) : null;
  const me = publicKey?.toBase58() ?? null;
  const wrongWallet = !!req && req.kind !== "buy" && me !== null && me !== owner;

  // Every change of request discards whatever the previous one was doing.
  // Sells and claims build immediately; buys wait for an amount.
  useEffect(() => {
    t.reset();
    if (!req) return;
    if (req.kind === "sell") t.build("/api/trade/close", { ownerPubkey: req.position.ownerPubkey, positionPubkey: req.position.pubkey });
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
  const o = t.built?.order;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={close}>
      <div className="w-full max-w-md rounded-2xl border border-line-strong bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-mute">
          {req.kind === "buy" ? req.eventTitle : req.position.eventMetadata.title}
        </div>
        <h3 className="display text-xl font-semibold">{title(req)}</h3>

        {!me ? (
          <div className="mt-4 flex flex-col items-start gap-2 text-sm text-dim">
            Connect the wallet that will sign.
            <WalletMultiButton />
          </div>
        ) : wrongWallet ? (
          <p className="mt-4 text-sm text-loss">
            This position belongs to {owner?.slice(0, 4)}…{owner?.slice(-4)}. Connect that wallet to trade it.
          </p>
        ) : (
          <>
            {req.kind === "buy" && (t.step === "idle" || (t.step === "error" && !t.signed)) ? (
              <form
                className="mt-4 flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  t.build("/api/trade/order", { ownerPubkey: me, marketId: req.marketId, isYes: req.isYes, usd: Number(amount) });
                }}
              >
                <label className="flex flex-col gap-1 text-xs text-dim">
                  USDC to spend (min $5) · current ask {cents(req.priceUsd)}
                  <input
                    type="number"
                    min={5}
                    step={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="num h-10 w-40 rounded-lg border border-line bg-raised px-3 text-fg focus:border-line-strong focus:outline-none"
                  />
                </label>
                <button type="submit" disabled={Number(amount) < 5} className="h-10 rounded-lg bg-live px-4 text-sm font-semibold text-black disabled:opacity-40">
                  Get quote
                </button>
              </form>
            ) : null}
            {req.kind === "buy" && (t.step === "idle" || (t.step === "error" && !t.signed)) ? (
              <TopUpButton
                className="mt-3"
                usd={Math.max(5, Number(amount) || 0)}
                label={t.step === "error" && /USDC/.test(t.error ?? "") ? `Swap SOL for ${fmtUsd(Math.max(5, Number(amount) || 0))} USDC and retry` : undefined}
                primary={t.step === "error" && /USDC/.test(t.error ?? "")}
                onDone={() => t.build("/api/trade/order", { ownerPubkey: me, marketId: req.marketId, isYes: req.isYes, usd: Number(amount) })}
              />
            ) : null}

            {t.step === "building" ? <p className="mt-4 text-sm text-dim">Building transaction…</p> : null}

            {t.step === "review" && t.built ? (
              <div className="mt-4 space-y-1.5 rounded-lg border border-line bg-raised p-3">
                {o ? (
                  <>
                    {o.isBuy ? (
                      <>
                        <Line k="You pay" v={fmtUsd(usd(o.orderCostUsd))} />
                        <Line k="Contracts" v={Number(o.newContractsDecimal).toLocaleString(undefined, { maximumFractionDigits: 2 })} />
                        <Line k="Max price per contract" v={cents(o.maxBuyPriceUsd)} />
                        <Line k="Pays if right" v={fmtUsd(usd(o.newPayoutUsd))} tone="win" />
                      </>
                    ) : (
                      <>
                        <Line k="Selling" v={`${Number(o.contractsDecimal).toLocaleString(undefined, { maximumFractionDigits: 2 })} contracts`} />
                        <Line k="Min price per contract" v={cents(o.minSellPriceUsd)} />
                        <Line k="Worst-case proceeds" v={fmtUsd(usd(o.minSellPriceUsd) * Number(o.contractsDecimal))} />
                        <Line k="Slippage allowed" v={`${(o.maxSlippageBps / 100).toFixed(1)}%`} tone="dim" />
                      </>
                    )}
                    <Line k="Est. fees" v={fmtUsd(usd(o.estimatedTotalFeeUsd))} tone="dim" />
                  </>
                ) : (
                  <Line
                    k="Payout"
                    v={fmtUsd(usd(t.built.position?.payoutAmountUsd ?? (req.kind !== "buy" ? req.position.payoutUsd : 0)))}
                    tone="win"
                  />
                )}
                <p className="pt-1 text-[11px] text-mute">Filled by Jupiter&apos;s keeper after you sign. Market orders; price can move before the fill.</p>
              </div>
            ) : null}

            {t.step === "signing" ? <p className="mt-4 text-sm text-dim">Approve in your wallet…</p> : null}
            {t.step === "submitting" ? <p className="mt-4 text-sm text-dim">Submitting…</p> : null}
            {t.step === "confirming" ? <p className="mt-4 text-sm text-dim">Sent. Waiting for the keeper to fill…</p> : null}
            {t.step === "done" ? (
              <p className="mt-4 text-sm text-win">
                {t.fill === "filled" ? "Filled." : `Order ${t.fill}.`}{" "}
                {t.signature ? (
                  <a className="underline" href={`https://solscan.io/tx/${t.signature}`} target="_blank" rel="noreferrer">
                    View on Solscan
                  </a>
                ) : null}
              </p>
            ) : null}
            {t.step === "error" ? <p className="mt-4 text-sm text-loss">{t.error}</p> : null}
          </>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button onClick={close} className="h-9 rounded-lg border border-line px-3 text-sm text-dim hover:text-fg">
            {t.step === "done" ? "Close" : "Cancel"}
          </button>
          {t.step === "review" && me && !wrongWallet ? (
            <button onClick={t.signAndSend} className="h-9 rounded-lg bg-live px-4 text-sm font-semibold text-black">
              Sign &amp; submit
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
