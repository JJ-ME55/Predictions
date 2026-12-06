"use client";

import { useState } from "react";
import type { GameGroup } from "@/lib/gameday";
import { allInCost, sideLabel } from "@/lib/gameday";
import type { Position } from "@/lib/types";
import { cents, fmtPct, fmtUsd } from "@/lib/money";
import { whenLabel } from "@/lib/chaos";
import { useEventMarkets } from "@/hooks/useGameday";
import { openTrade } from "@/lib/tradeStore";
import { ShareButton } from "./ShareButton";
import { TeamChip, Ticket, TicketHeader } from "./Ticket";

function statusWhen(g: GameGroup): string | null {
  if (g.status === "upcoming") return whenLabel(g.beginAt);
  if (g.status === "resolving") return "resolving";
  if (g.status === "final") return "final";
  if (g.status === "open") return "no live feed";
  return null;
}

function Fig({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return (
    <div className="flex flex-col">
      <dt className="text-[9px] uppercase tracking-[0.12em] text-mute">{k}</dt>
      <dd className={`mt-0.5 leading-none ${muted ? "text-mute line-through" : "text-fg"}`}>{v}</dd>
    </div>
  );
}

function Row({ p, color }: { p: Position; color: string | null }) {
  const { side, what } = sideLabel(p);
  const pnl = Number(p.pnlUsdAfterFees ?? p.pnlUsd) / 1e6;
  const pnlPct = p.pnlUsdAfterFeesPercent ?? p.pnlUsdPercent;
  const resolved = p.marketMetadata?.result;
  const won = resolved != null && ((resolved === "yes") === p.isYes);
  const tone = resolved ? (won ? "text-win" : "text-loss") : pnl > 0 ? "text-win" : pnl < 0 ? "text-loss" : "text-dim";
  const action = p.claimable ? (
    <button onClick={() => openTrade({ kind: "claim", position: p })} className="h-9 flex-1 rounded-lg bg-live px-4 text-xs font-semibold text-bg sm:flex-none">
      Claim {fmtUsd(Number(p.payoutUsd) / 1e6)}
    </button>
  ) : !resolved && p.marketMetadata?.status === "open" ? (
    <button onClick={() => openTrade({ kind: "sell", position: p })} className="h-9 flex-1 rounded-lg bg-fg px-4 text-xs font-semibold text-bg hover:opacity-90 sm:flex-none">
      Cash out
    </button>
  ) : null;
  const share =
    !resolved && p.marketMetadata?.status === "open" ? (
      <ShareButton
        legs={[{ eventId: p.eventId, marketId: p.marketId, isYes: p.isYes }]}
        owner={p.ownerPubkey}
        text={`I'm ${p.isYes ? "backing" : "fading"} ${what} at ${cents(p.avgPriceUsd)} on Evens. Back me or fade me:`}
        label=""
        className="w-9 justify-center px-0"
      />
    ) : null;
  return (
    <li className="py-2.5">
      {/* Line 1: side, team, P&L. Line 2: the money story, with the actions beside it when they fit. */}
      <div className="flex items-center gap-2">
        <span className="num inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-bg px-2 py-1 text-[11px] font-bold text-fg">
          <TeamChip color={color} />
          {p.marketMetadata?.team?.abbreviation ? `${p.isYes ? "" : "NO · "}${p.marketMetadata.team.abbreviation.toUpperCase()}` : side}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          {what}
          {p.marketMetadata?.periodType ? <span className="ml-1 text-xs font-normal text-dim">{p.marketMetadata.periodType} {p.marketMetadata.periodNumber ?? ""}</span> : null}
        </span>
        <span className={`num shrink-0 text-sm font-semibold ${tone}`}>
          {resolved ? (won ? "WON" : "LOST") : fmtUsd(pnl, { sign: true })}
          {!resolved ? <span className="ml-1 text-[11px] font-normal text-dim">{fmtPct(pnlPct)}</span> : null}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {/* Three labelled figures so stake, price and payout never read as one number. */}
        <dl className="num flex items-end gap-4 text-[11px]">
          <Fig k="Stake" v={fmtUsd(allInCost(p))} />
          <Fig k="Price" v={resolved ? cents(p.avgPriceUsd) : `${cents(p.avgPriceUsd)} → ${cents(p.markPriceUsd)}`} />
          <Fig k={resolved ? (won ? "Paid" : "Would have paid") : "Pays"} v={fmtUsd(Number(p.payoutUsd) / 1e6)} muted={!!resolved && !won} />
        </dl>
        <span className="flex w-full items-center gap-2 sm:w-auto">
          {share}
          {action}
        </span>
      </div>
    </li>
  );
}

function MoreMarkets({ eventId, eventTitle, heldIds }: { eventId: string; eventTitle: string; heldIds: Set<string> }) {
  const q = useEventMarkets(eventId);
  if (q.isPending) return <p className="text-xs text-dim">Loading markets…</p>;
  if (q.error || !q.data?.markets) return <p className="text-xs text-dim">No extra markets.</p>;
  const others = q.data.markets.filter((m) => !heldIds.has(m.marketId) && m.status === "open").slice(0, 12);
  if (others.length === 0) return <p className="text-xs text-dim">You hold every open market on this game.</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {others.map((m) => {
        const label = `${m.team?.name ?? m.title}${m.sportsLine != null && m.sportsLine !== "" ? ` ${Number(m.sportsLine) > 0 ? "+" : ""}${Number(m.sportsLine)}` : ""}`;
        const buy = (isYes: boolean) =>
          openTrade({ kind: "buy", marketId: m.marketId, eventId: m.eventId, eventTitle, marketTitle: label, isYes, priceUsd: isYes ? m.pricing.buyYesPriceUsd : m.pricing.buyNoPriceUsd });
        return (
          <li key={m.marketId} className="num flex items-center gap-1 rounded-md border border-line bg-bg py-0.5 pl-2 pr-0.5 text-[11px] text-dim">
            <span className="text-fg">{label}</span>
            {m.sportsMarketType ? <span className="text-dim">{m.sportsMarketType}</span> : null}
            <button onClick={() => buy(true)} className="rounded px-1.5 py-0.5 text-fg hover:bg-raised" title="Buy YES">
              Y {cents(m.pricing.buyYesPriceUsd)}
            </button>
            {m.pricing.buyNoPriceUsd > 0 ? (
              <button onClick={() => buy(false)} className="rounded px-1.5 py-0.5 text-dim hover:bg-raised" title="Buy NO">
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
              <div className="display text-3xl font-bold leading-none">{g.score.score}</div>
              {live && g.score.period ? <div className="num mt-0.5 text-[10px] text-dim">{g.score.period} {g.score.elapsed ?? ""}</div> : null}
            </div>
          ) : undefined
        }
      />
      <ul className="mt-1 divide-y divide-line">
        {g.positions.map((p) => (
          <Row key={p.pubkey} p={p} color={p.marketMetadata?.team?.color ?? null} />
        ))}
      </ul>
      <footer className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
        <span className="num text-xs text-dim">
          {g.claimable > 0 ? (
            <span className="text-win">{fmtUsd(g.claimable)} to claim</span>
          ) : (
            <>
              if right <span className="text-win">{fmtUsd(g.bestCase - g.exposure, { sign: true })}</span>
              <span className="mx-1.5 text-mute">·</span>
              if wrong <span className="text-loss">{fmtUsd(-g.exposure, { sign: true })}</span>
            </>
          )}
        </span>
        <button onClick={() => setOpen((v) => !v)} className="text-xs text-dim underline-offset-2 hover:underline">
          {open ? "Hide" : "More on this game"}
        </button>
      </footer>
      {open ? (
        <div className="border-t border-line pt-3">
          <MoreMarkets eventId={g.eventId} eventTitle={g.title} heldIds={heldIds} />
        </div>
      ) : null}
    </Ticket>
  );
}
