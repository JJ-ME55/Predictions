"use client";

import { useState } from "react";
import type { GameGroup } from "@/lib/gameday";
import { sideLabel } from "@/lib/gameday";
import type { Position } from "@/lib/types";
import { cents, fmtPct, fmtUsd } from "@/lib/money";
import { whenLabel } from "@/lib/chaos";
import { useEventMarkets } from "@/hooks/useGameday";
import { openTrade } from "@/lib/tradeStore";
import { Ticket, TicketHeader } from "./Ticket";

function statusWhen(g: GameGroup): string | null {
  if (g.status === "upcoming") return whenLabel(g.beginAt);
  if (g.status === "resolving") return "resolving";
  if (g.status === "final") return "final";
  if (g.status === "open") return "no live feed";
  return null;
}

function Row({ p, color }: { p: Position; color: string | null }) {
  const { side, what } = sideLabel(p);
  const pnl = Number(p.pnlUsdAfterFees ?? p.pnlUsd) / 1e6;
  const pnlPct = p.pnlUsdAfterFeesPercent ?? p.pnlUsdPercent;
  const resolved = p.marketMetadata?.result;
  const won = resolved != null && ((resolved === "yes") === p.isYes);
  const tone = resolved ? (won ? "text-[#16a34a]" : "text-[#dc2626]") : pnl > 0 ? "text-[#16a34a]" : pnl < 0 ? "text-[#dc2626]" : "text-[#55606e]";
  return (
    <li className="py-2.5">
      <div className="flex items-center gap-2">
        <span className="num shrink-0 rounded-md px-2 py-1 text-[11px] font-bold text-white" style={{ background: color ?? (side === "YES" ? "#2563eb" : "#db2777") }}>
          {side}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          {what}
          {p.marketMetadata?.periodType ? <span className="ml-1 text-xs font-normal text-[#8a8f98]">{p.marketMetadata.periodType} {p.marketMetadata.periodNumber ?? ""}</span> : null}
        </span>
        <span className={`num shrink-0 text-sm font-semibold ${tone}`}>
          {resolved ? (won ? "WON" : "LOST") : fmtUsd(pnl, { sign: true })}
          {!resolved ? <span className="ml-1 text-[11px] font-normal text-[#8a8f98]">{fmtPct(pnlPct)}</span> : null}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="num min-w-0 truncate text-[11px] text-[#8a8f98]">
          {fmtUsd(Number(p.sizeUsd) / 1e6)} at {cents(p.avgPriceUsd)} → now {cents(p.markPriceUsd)} · pays {fmtUsd(Number(p.payoutUsd) / 1e6)}
        </span>
        {p.claimable ? (
          <button onClick={() => openTrade({ kind: "claim", position: p })} className="h-7 shrink-0 rounded-lg bg-[#16a34a] px-3 text-xs font-semibold text-white">
            Claim
          </button>
        ) : !resolved && p.marketMetadata?.status === "open" ? (
          <button onClick={() => openTrade({ kind: "sell", position: p })} className="h-7 shrink-0 rounded-lg border border-[#e5e7eb] px-3 text-xs font-semibold text-[#111] hover:bg-[#f3f4f6]">
            Cash out
          </button>
        ) : null}
      </div>
    </li>
  );
}

function MoreMarkets({ eventId, eventTitle, heldIds }: { eventId: string; eventTitle: string; heldIds: Set<string> }) {
  const q = useEventMarkets(eventId);
  if (q.isPending) return <p className="text-xs text-[#8a8f98]">Loading markets…</p>;
  if (q.error || !q.data?.markets) return <p className="text-xs text-[#8a8f98]">No extra markets.</p>;
  const others = q.data.markets.filter((m) => !heldIds.has(m.marketId) && m.status === "open").slice(0, 12);
  if (others.length === 0) return <p className="text-xs text-[#8a8f98]">You hold every open market on this game.</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {others.map((m) => {
        const label = `${m.team?.name ?? m.title}${m.sportsLine != null && m.sportsLine !== "" ? ` ${Number(m.sportsLine) > 0 ? "+" : ""}${Number(m.sportsLine)}` : ""}`;
        const buy = (isYes: boolean) =>
          openTrade({ kind: "buy", marketId: m.marketId, eventTitle, marketTitle: label, isYes, priceUsd: isYes ? m.pricing.buyYesPriceUsd : m.pricing.buyNoPriceUsd });
        return (
          <li key={m.marketId} className="num flex items-center gap-1 rounded-md border border-[#e5e7eb] bg-[#f8f9fb] py-0.5 pl-2 pr-0.5 text-[11px] text-[#55606e]">
            <span className="text-[#111]">{label}</span>
            {m.sportsMarketType ? <span className="text-[#8a8f98]">{m.sportsMarketType}</span> : null}
            <button onClick={() => buy(true)} className="rounded px-1.5 py-0.5 text-[#2563eb] hover:bg-[#dbeafe]" title="Buy YES">
              Y {cents(m.pricing.buyYesPriceUsd)}
            </button>
            {m.pricing.buyNoPriceUsd > 0 ? (
              <button onClick={() => buy(false)} className="rounded px-1.5 py-0.5 text-[#db2777] hover:bg-[#fce7f3]" title="Buy NO">
                N {cents(m.pricing.buyNoPriceUsd)}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** One game the wallet holds positions in, as a ticket. */
export function GameCard({ g }: { g: GameGroup }) {
  const [open, setOpen] = useState(false);
  const heldIds = new Set(g.positions.map((p) => p.marketId));
  const colors = g.positions.map((p) => p.marketMetadata?.team?.color ?? null).filter((c): c is string => !!c);
  const left = colors[0] ?? null;
  const right = colors[1] ?? colors[0] ?? null;
  const live = g.status === "live";
  return (
    <Ticket left={left} right={right} live={live}>
      <TicketHeader
        league={g.subcategory}
        title={g.title}
        live={live}
        score={g.score?.score ?? null}
        when={statusWhen(g)}
        right={
          g.score?.score ? (
            <div className="shrink-0 text-right">
              <div className="num display text-2xl font-bold leading-none">{g.score.score}</div>
              {live && g.score.period ? <div className="num mt-0.5 text-[10px] text-[#8a8f98]">{g.score.period} {g.score.elapsed ?? ""}</div> : null}
            </div>
          ) : undefined
        }
      />
      <ul className="mt-1 divide-y divide-[#eef0f3]">
        {g.positions.map((p) => (
          <Row key={p.pubkey} p={p} color={p.marketMetadata?.team?.color ?? null} />
        ))}
      </ul>
      <footer className="flex items-center justify-between gap-2 border-t border-[#eef0f3] pt-2.5">
        <span className="num text-xs text-[#55606e]">
          {g.claimable > 0 ? (
            <span className="text-[#16a34a]">{fmtUsd(g.claimable)} to claim</span>
          ) : (
            <>
              now <span className={g.pnl >= 0 ? "text-[#16a34a]" : "text-[#dc2626]"}>{fmtUsd(g.pnl, { sign: true })}</span>
              <span className="mx-1.5 text-[#c9ced6]">·</span>
              if right <span className="text-[#16a34a]">{fmtUsd(g.bestCase - g.exposure, { sign: true })}</span>
              <span className="mx-1.5 text-[#c9ced6]">·</span>
              if wrong <span className="text-[#dc2626]">{fmtUsd(-g.exposure, { sign: true })}</span>
            </>
          )}
        </span>
        <button onClick={() => setOpen((v) => !v)} className="text-xs text-[#55606e] underline-offset-2 hover:underline">
          {open ? "Hide" : "More on this game"}
        </button>
      </footer>
      {open ? (
        <div className="border-t border-[#eef0f3] pt-3">
          <MoreMarkets eventId={g.eventId} eventTitle={g.title} heldIds={heldIds} />
        </div>
      ) : null}
    </Ticket>
  );
}
