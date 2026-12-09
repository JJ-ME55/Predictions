"use client";

import { useEffect, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { cleanTitle, estimateCombo, mult, STAKES, type ComboRecord, type Stake } from "@/lib/chaos";
import { addCombo, removeSlipLeg, update, type ChaosSession } from "@/lib/chaosStore";
import { useCombo } from "@/hooks/useCombo";
import { fmtUsd } from "@/lib/money";
import { ShareButton } from "@/components/ShareButton";
import { fmtMult } from "@/lib/share";

function useCountdown(iso: string | undefined) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) return;
    const end = Date.parse(iso);
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [iso]);
  return left;
}

/** The slip: legs, stake, a live quote from Jupiter, and one signature to place it. */
export function ComboSheet({ session, onClose }: { session: ChaosSession; onClose: () => void }) {
  const c = useCombo();
  const legs = session.slip;
  const stake = session.stake;
  const est = estimateCombo(legs, stake);
  const left = useCountdown(c.quote?.quote.quoteExpiresAt);
  const expired = c.step === "quoted" && left === 0;
  const pays = c.quote ? Number(c.quote.quote.netReceiveE6) / 1e6 : est;
  const canPlace = legs.length >= 2;

  // Any change to the slip or stake invalidates the quote.
  const key = `${legs.map((l) => l.marketId).join(",")}|${stake}`;
  useEffect(() => {
    c.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const finish = (mode: ComboRecord["mode"]) => {
    addCombo({
      id: `combo:${Date.now()}`,
      at: Date.now(),
      legs,
      stake,
      payout: pays,
      mode,
      status: mode === "live" ? "placed" : undefined,
      signature: c.signature,
      orderId: c.quote?.id ?? null,
      owner: mode === "live" ? c.me : null,
    });
    onClose();
  };

  useEffect(() => {
    if (c.step === "done") finish("live");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.step]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-3" onClick={onClose}>
      <div className="flex max-h-[88vh] w-full max-w-md flex-col rounded-t-2xl border border-line-strong bg-card sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex items-baseline justify-between border-b border-line px-5 py-4">
          <h3 className="display text-3xl font-bold leading-none">Combo slip</h3>
          <span className="flex items-center gap-2">
            <span className="num text-xs text-mute">{legs.length} {legs.length === 1 ? "leg" : "legs"} · all must win</span>
            {legs.length >= 2 ? (
              <ShareButton
                legs={legs.map((l) => ({ eventId: l.eventId, marketId: l.marketId, isYes: true }))}
                text={`My ${legs.length}-leg combo on Evens pays ${fmtMult(est / stake)}. Take it or fade it:`}
                className="h-7 px-2 text-[11px]"
              />
            ) : null}
          </span>
        </header>

        <ul className="divide-y divide-line overflow-y-auto px-5">
          {legs.length === 0 ? <li className="py-8 text-center text-sm text-mute">Swipe a few games to add legs.</li> : null}
          {legs.map((l) => (
            <li key={l.marketId} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="num shrink-0 rounded-md border bg-bg px-2 py-1 text-[11px] font-bold text-fg" style={{ borderColor: l.color ?? "var(--line-strong)" }}>
                {l.abbr ?? l.side}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-fg">{l.side} to win</div>
                <div className="truncate text-[11px] text-mute">{cleanTitle(l.league, l.title)}</div>
              </div>
              <span className="num shrink-0 text-xs text-dim">
                {Math.round(l.price * 100)}¢ <span className="text-mute">{mult(l.price)}</span>
              </span>
              <button onClick={() => removeSlipLeg(l.marketId)} className="h-7 w-7 shrink-0 rounded-full border border-line text-xs text-mute hover:text-fg" aria-label="Remove leg">
                ✕
              </button>
            </li>
          ))}
        </ul>

        <div className="border-t border-line px-5 py-4">
          <div className="flex items-center gap-1.5">
            <span className="num mr-1 text-[11px] uppercase tracking-wider text-mute">Stake</span>
            {STAKES.map((v) => (
              <button
                key={v}
                onClick={() => update({ stake: v as Stake })}
                className={`num h-8 flex-1 rounded-full border text-xs font-semibold ${stake === v ? "border-fg bg-fg text-bg" : "border-line bg-raised text-fg"}`}
              >
                {fmtUsd(v).replace(".00", "")}
              </button>
            ))}
          </div>

          <div className="num mt-4 flex items-end justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-mute">{c.quote ? "Pays if all win" : "Pays if all win (est.)"}</div>
              <div className="num text-3xl font-semibold text-fg">{canPlace ? fmtUsd(pays) : "—"}</div>
            </div>
            <div className="text-right text-xs text-dim">
              {canPlace ? (
                <>
                  <div>{fmtUsd(stake)} → {mult(stake / pays)}</div>
                  {c.quote && left != null ? <div className={expired ? "text-loss" : "text-mute"}>{expired ? "quote expired" : `quote good for ${left}s`}</div> : null}
                </>
              ) : (
                "need 2 legs"
              )}
            </div>
          </div>

          {c.error ? <p className="mt-3 text-sm text-loss">{c.error}</p> : null}

          <div className="mt-4 flex flex-col gap-2">
            {!c.canTrade ? (
              <>
                <div className="flex flex-col items-start gap-2 text-xs text-dim">
                  <span>Combos settle in USDC. Connect a wallet holding USDC to place it for real.</span>
                  <WalletMultiButton />
                </div>
                <button onClick={() => finish("demo")} disabled={!canPlace} className="h-11 rounded-xl bg-live text-sm font-semibold text-black disabled:opacity-40">
                  Save as demo combo
                </button>
              </>
            ) : c.step === "idle" || c.step === "error" || expired ? (
              <button onClick={() => c.getQuote(legs, stake)} disabled={!canPlace} className="h-11 rounded-xl bg-live text-sm font-semibold text-black disabled:opacity-40">
                {expired ? "Quote again" : "Get Jupiter's quote"}
              </button>
            ) : c.step === "quoting" ? (
              <button disabled className="h-11 rounded-xl bg-raised text-sm text-dim">
                Quoting…
              </button>
            ) : c.step === "quoted" ? (
              <button onClick={c.signAndPlace} className="h-11 rounded-xl bg-loss text-sm font-semibold text-white">
                Sign &amp; place · {fmtUsd(Number(c.quote!.quote.totalRequiredE6) / 1e6)} USDC
              </button>
            ) : (
              <button disabled className="h-11 rounded-xl bg-raised text-sm text-dim">
                {c.step === "signing" ? "Approve in your wallet…" : "Placing…"}
              </button>
            )}
            <p className="text-[11px] text-mute">
              One USDC transfer funds the whole combo. Jupiter&apos;s combo quote is firm for about a minute. Combos pay only if every leg wins.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
