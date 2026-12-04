"use client";

import { useTopUp } from "@/hooks/useTopUp";
import { fmtUsd } from "@/lib/money";

/**
 * "Pay with SOL": swaps enough SOL for `usd` USDC through Jupiter in one tap,
 * then calls onDone so the caller can carry on with the pick.
 */
export function TopUpButton({
  usd,
  onDone,
  label,
  primary = false,
  className = "",
}: {
  usd: number;
  onDone?: () => void;
  label?: string;
  primary?: boolean;
  className?: string;
}) {
  const t = useTopUp();
  const busy = t.step === "quoting" || t.step === "signing" || t.step === "swapping";
  const text =
    t.step === "quoting" ? "Pricing…" : t.step === "signing" ? "Approve the swap in your wallet…" : t.step === "swapping" ? "Swapping…" : label ?? `Pay with SOL · ${fmtUsd(usd)}`;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <button
        type="button"
        disabled={busy || usd < 1}
        onClick={async () => {
          if (await t.run(usd)) onDone?.();
        }}
        className={
          primary
            ? "h-10 rounded-lg bg-live px-4 text-sm font-semibold text-bg disabled:opacity-40"
            : "h-9 rounded-lg border border-line-strong px-3 text-xs text-fg hover:border-fg disabled:opacity-40"
        }
      >
        {text}
      </button>
      {t.step === "done" && t.result ? (
        <span className="text-[11px] text-win">
          Swapped {t.result.sol.toFixed(4)} SOL for {fmtUsd(t.result.usdc)} USDC.{" "}
          <a className="underline" href={`https://solscan.io/tx/${t.result.signature}`} target="_blank" rel="noreferrer">
            Solscan
          </a>
        </span>
      ) : null}
      {t.step === "error" && t.error ? <span className="text-[11px] text-loss">{t.error}</span> : null}
      {t.step === "idle" ? <span className="text-[11px] text-mute">Routed by Jupiter. Two approvals: the swap, then the pick.</span> : null}
    </div>
  );
}
