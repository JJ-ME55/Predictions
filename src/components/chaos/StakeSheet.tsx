"use client";

import { useEffect, useRef, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { STAKES, type Stake } from "@/lib/chaos";
import { spent, update, type ChaosSession } from "@/lib/chaosStore";
import { fmtUsd } from "@/lib/money";
import { TopUpButton } from "@/components/TopUpButton";

const HOLD_MS = 900;

/** Stake, session cap and the hold-to-arm switch. Demo picks never need arming. */
export function StakeSheet({ session, canTrade, onClose }: { session: ChaosSession; canTrade: boolean; onClose: () => void }) {
  const [hold, setHold] = useState(0);
  const timer = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const used = spent(session);

  const stopHold = () => {
    if (timer.current) window.clearTimeout(timer.current);
    if (raf.current) window.cancelAnimationFrame(raf.current);
    timer.current = raf.current = null;
    setHold(0);
  };
  const startHold = () => {
    if (!canTrade) return;
    const t0 = performance.now();
    const tick = () => {
      setHold(Math.min(1, (performance.now() - t0) / HOLD_MS));
      raf.current = window.requestAnimationFrame(tick);
    };
    raf.current = window.requestAnimationFrame(tick);
    timer.current = window.setTimeout(() => {
      stopHold();
      update({ armed: true });
    }, HOLD_MS);
  };
  useEffect(() => stopHold, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-line-strong bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="display text-3xl font-bold leading-none">Per swipe</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {STAKES.map((s) => (
            <button
              key={s}
              onClick={() => update({ stake: s as Stake })}
              className={`num h-12 rounded-xl border text-lg font-semibold ${
                session.stake === s ? "border-fg bg-fg text-bg" : "border-line bg-raised text-fg"
              }`}
            >
              {fmtUsd(s)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-mute">Jupiter&apos;s minimum order is $5. Every swipe is a market order for this amount.</p>

        <h3 className="display mt-5 text-3xl font-bold leading-none">Session cap</h3>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[25, 50, 100, 250].map((c) => (
            <button
              key={c}
              onClick={() => update({ cap: c })}
              className={`num h-10 rounded-xl border text-sm ${session.cap === c ? "border-fg bg-fg text-bg" : "border-line bg-raised text-fg"}`}
            >
              {fmtUsd(c)}
            </button>
          ))}
        </div>
        <p className="num mt-2 text-[11px] text-mute">
          {fmtUsd(used)} of {fmtUsd(session.cap)} used this session. Swipes stop at the cap.
        </p>

        <h3 className="display mt-5 text-3xl font-bold leading-none">Real money</h3>
        {!canTrade ? (
          <div className="mt-2 flex flex-col items-start gap-2 text-sm text-dim">
            Without a wallet, swipes go to a demo ledger. Connect to trade for real.
            <WalletMultiButton />
          </div>
        ) : session.armed ? (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-sm text-live">Armed. Each swipe spends {fmtUsd(session.stake)} USDC after you sign.</span>
            <button onClick={() => update({ armed: false })} className="h-9 shrink-0 rounded-lg border border-line-strong px-3 text-xs text-fg">
              Disarm
            </button>
          </div>
        ) : (
          <button
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            className="relative mt-2 h-12 w-full touch-none select-none overflow-hidden rounded-xl border border-live text-sm font-semibold text-live"
          >
            <span className="absolute inset-y-0 left-0 bg-live-dim" style={{ width: `${hold * 100}%` }} />
            <span className="relative">Hold to arm real trades</span>
          </button>
        )}
        {canTrade ? (
          <div className="mt-3 border-t border-line pt-3">
            <div className="mb-1 text-[11px] uppercase tracking-widest text-mute">Only holding SOL?</div>
            <TopUpButton usd={session.stake} label={`Swap SOL for ${fmtUsd(session.stake)} USDC`} />
          </div>
        ) : null}

        <div className="mt-5 flex justify-end">
          <button onClick={onClose} className="h-9 rounded-lg bg-live px-4 text-sm font-semibold text-black">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
