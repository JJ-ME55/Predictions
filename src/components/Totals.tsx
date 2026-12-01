import type { Totals as T } from "@/lib/gameday";
import { fmtUsd } from "@/lib/money";

function Stat({ label, value, tone }: { label: string; value: string; tone?: "win" | "loss" | "live" }) {
  const color = tone === "win" ? "text-win" : tone === "loss" ? "text-loss" : tone === "live" ? "text-live" : "text-fg";
  return (
    <div className="flex min-w-[120px] flex-col gap-0.5 border-l border-line pl-4 first:border-l-0 first:pl-0">
      <span className="text-[11px] uppercase tracking-wider text-mute">{label}</span>
      <span className={`display text-2xl font-semibold ${color}`}>{value}</span>
    </div>
  );
}

export function TotalsBar({ t }: { t: T }) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-xl border border-line bg-raised px-5 py-4">
      <Stat label="Games" value={`${t.games}`} />
      <Stat label="Live now" value={`${t.live}`} tone={t.live > 0 ? "live" : undefined} />
      <Stat label="At risk" value={fmtUsd(t.exposure)} />
      <Stat label="Mark value" value={fmtUsd(t.value)} />
      <Stat label="Unrealised, after fees" value={fmtUsd(t.pnl, { sign: true })} tone={t.pnl > 0 ? "win" : t.pnl < 0 ? "loss" : undefined} />
      <Stat label="Best case" value={fmtUsd(t.bestCase - t.exposure, { sign: true })} tone="win" />
      <Stat label="Worst case" value={fmtUsd(-t.exposure, { sign: true })} tone={t.exposure > 0 ? "loss" : undefined} />
      {t.claimable > 0 ? <Stat label="Claimable" value={fmtUsd(t.claimable)} tone="win" /> : null}
    </div>
  );
}
