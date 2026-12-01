"use client";

import { useState } from "react";
import type { GameGroup } from "@/lib/gameday";
import { sideLabel } from "@/lib/gameday";
import type { Position } from "@/lib/types";
import { cents, fmtPct, fmtUsd } from "@/lib/money";
import { useEventMarkets } from "@/hooks/useGameday";
import { openTrade } from "@/lib/tradeStore";

function kickoff(beginAt: number | null) {
  if (beginAt == null) return "";
  const d = new Date(beginAt * 1000);
  const diff = beginAt - Date.now() / 1000;
  if (diff > 0 && diff < 86400) {
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    return h > 0 ? `in ${h}h ${m}m` : `in ${m}m`;
  }
  return d.toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

function StatusPill({ g }: { g: GameGroup }) {
  if (g.status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-live-dim px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-live">
        <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" />
        Live {g.score?.period ? `· ${g.score.period}` : ""}
        {g.score?.elapsed ? ` ${g.score.elapsed}` : ""}
      </span>
    );
  }
  if (g.status === "upcoming") {
    return (
      <span className="rounded-full bg-up-dim px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-up">
        Kickoff {kickoff(g.beginAt)}
      </span>
    );
  }
  if (g.status === "resolving") {
    return <span className="rounded-full border border-up/40 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-up">Resolving</span>;
  }
  if (g.status === "final") {
    return <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-dim">Final</span>;
  }
  return (
    <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-dim" title="Market is open but no live score feed; may be suspended or postponed">
      Open · no live feed
    </span>
  );
}

function Row({ p }: { p: Position }) {
  const { side, what } = sideLabel(p);
  const pnl = Number(p.pnlUsdAfterFees ?? p.pnlUsd) / 1e6;
  const pnlPct = p.pnlUsdAfterFeesPercent ?? p.pnlUsdPercent;
  const resolved = p.marketMetadata?.result;
  const won = resolved != null && ((resolved === "yes") === p.isYes);
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-2">
      <span
        className={`num rounded px-1.5 py-0.5 text-[10px] font-bold ${
          side === "YES" ? "bg-yes/15 text-yes" : "bg-no/15 text-no"
        }`}
      >
        {side}
      </span>
      <span className="min-w-0 truncate text-sm text-fg">
        {what}
        {p.marketMetadata?.periodType ? <span className="ml-1 text-xs text-mute">{p.marketMetadata.periodType} {p.marketMetadata.periodNumber ?? ""}</span> : null}
      </span>
      <span className={`num text-right text-sm ${resolved ? (won ? "text-win" : "text-loss") : pnl > 0 ? "text-win" : pnl < 0 ? "text-loss" : "text-dim"}`}>
        {resolved ? (won ? "WON" : "LOST") : fmtUsd(pnl, { sign: true })}
        <span className="ml-1 text-[11px] text-mute">{resolved ? "" : fmtPct(pnlPct)}</span>
      </span>
      <span className="num col-start-2 col-span-2 flex flex-wrap items-center gap-x-1.5 text-[11px] text-mute">
        <span>
          {Number(p.contractsDecimal).toLocaleString(undefined, { maximumFractionDigits: 0 })} × {cents(p.avgPriceUsd)}
          <span> → </span>
          <span className="text-dim">{cents(p.markPriceUsd)}</span>
          <span className="mx-1.5">·</span>
          {fmtUsd(Number(p.sizeUsd) / 1e6)} at risk · pays {fmtUsd(Number(p.payoutUsd) / 1e6)}
        </span>
        {p.claimable ? (
          <button onClick={() => openTrade({ kind: "claim", position: p })} className="rounded border border-win/50 px-1.5 py-0.5 text-[10px] font-semibold text-win hover:bg-win/10">
            Claim
          </button>
        ) : !resolved && p.marketMetadata?.status === "open" ? (
          <button onClick={() => openTrade({ kind: "sell", position: p })} className="rounded border border-line-strong px-1.5 py-0.5 text-[10px] font-semibold text-dim hover:text-fg">
            Sell
          </button>
        ) : null}
      </span>
    </li>
  );
}

function MoreMarkets({ eventId, eventTitle, heldIds }: { eventId: string; eventTitle: string; heldIds: Set<string> }) {
  const q = useEventMarkets(eventId);
  if (q.isPending) return <p className="text-xs text-mute">Loading markets…</p>;
  if (q.error || !q.data?.markets) return <p className="text-xs text-mute">No extra markets.</p>;
  const others = q.data.markets.filter((m) => !heldIds.has(m.marketId) && m.status === "open").slice(0, 12);
  if (others.length === 0) return <p className="text-xs text-mute">You hold every open market on this game.</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {others.map((m) => {
        const label = `${m.team?.name ?? m.title}${m.sportsLine != null && m.sportsLine !== "" ? ` ${Number(m.sportsLine) > 0 ? "+" : ""}${Number(m.sportsLine)}` : ""}`;
        const buy = (isYes: boolean) =>
          openTrade({
            kind: "buy",
            marketId: m.marketId,
            eventTitle: eventTitle,
            marketTitle: label,
            isYes,
            priceUsd: isYes ? m.pricing.buyYesPriceUsd : m.pricing.buyNoPriceUsd,
          });
        return (
          <li key={m.marketId} className="num flex items-center gap-1 rounded-md border border-line bg-raised py-0.5 pl-2 pr-0.5 text-[11px] text-dim">
            <span className="text-fg">{label}</span>
            {m.sportsMarketType ? <span className="text-mute">{m.sportsMarketType}</span> : null}
            <button onClick={() => buy(true)} className="rounded px-1.5 py-0.5 text-yes hover:bg-yes/15" title="Buy YES">
              Y {cents(m.pricing.buyYesPriceUsd)}
            </button>
            {m.pricing.buyNoPriceUsd > 0 ? (
              <button onClick={() => buy(false)} className="rounded px-1.5 py-0.5 text-no hover:bg-no/15" title="Buy NO">
                N {cents(m.pricing.buyNoPriceUsd)}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function GameCard({ g }: { g: GameGroup }) {
  const [open, setOpen] = useState(false);
  const heldIds = new Set(g.positions.map((p) => p.marketId));
  const live = g.status === "live";
  return (
    <article
      className={`rounded-xl border bg-card ${live ? "border-live/40 shadow-[0_0_0_1px_rgba(198,255,62,0.15)]" : "border-line"}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1 basis-48">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-mute">{g.subcategory}</span>
            <StatusPill g={g} />
          </div>
          <h3 className="display mt-1 truncate text-xl font-semibold">{g.title}</h3>
        </div>
        {g.score?.score ? (
          <div className="text-right">
            <div className="num display text-3xl font-bold leading-none text-fg">{g.score.score}</div>
            <div className="mt-1 text-[11px] text-mute">
              {g.score.homeTeam} v {g.score.awayTeam}
            </div>
          </div>
        ) : null}
      </header>
      <ul className="divide-y divide-line px-4">
        {g.positions.map((p) => (
          <Row key={p.pubkey} p={p} />
        ))}
      </ul>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
        <span className="num text-xs text-dim">
          {g.claimable > 0 ? (
            <span className="text-win">{fmtUsd(g.claimable)} claimable</span>
          ) : (
            <>
              now <span className={g.pnl >= 0 ? "text-win" : "text-loss"}>{fmtUsd(g.pnl, { sign: true })}</span>
              <span className="mx-1.5">·</span>
              best <span className="text-win">{fmtUsd(g.bestCase - g.exposure, { sign: true })}</span>
              <span className="mx-1.5">·</span>
              worst <span className="text-loss">{fmtUsd(-g.exposure, { sign: true })}</span>
            </>
          )}
        </span>
        <button onClick={() => setOpen((v) => !v)} className="text-xs text-dim underline-offset-2 hover:text-fg hover:underline">
          {open ? "Hide" : "More on this game"}
        </button>
      </footer>
      {open ? (
        <div className="border-t border-line px-4 py-3">
          <MoreMarkets eventId={g.eventId} eventTitle={g.title} heldIds={heldIds} />
        </div>
      ) : null}
    </article>
  );
}
