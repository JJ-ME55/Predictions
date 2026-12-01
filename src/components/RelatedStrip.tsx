"use client";

import { useRelatedEvents } from "@/hooks/useGameday";
import { cardFor, leagueMeta, whenLabel, type Side } from "@/lib/chaos";
import { openTrade } from "@/lib/tradeStore";
import type { PredictionEvent } from "@/lib/types";

function SideButton({ s, title, color }: { s: Side; title: string; color: string | null }) {
  return (
    <button
      onClick={() =>
        openTrade({ kind: "buy", marketId: s.marketId, eventTitle: title, marketTitle: s.name, isYes: true, priceUsd: s.price * 1e6 })
      }
      className="num flex h-9 flex-1 items-center justify-between rounded-lg border border-line bg-bg px-2.5 text-xs text-fg hover:border-line-strong"
      title={`Buy ${s.name} to win`}
    >
      <span className="truncate font-semibold" style={{ color: color ?? undefined }}>
        {s.abbr ?? s.name}
      </span>
      <span className="text-dim">{Math.round(s.price * 100)}¢</span>
    </button>
  );
}

function Tile({ e, score }: { e: PredictionEvent; score: string | null }) {
  const c = cardFor(e);
  const league = leagueMeta(e.subcategory);
  return (
    <li className="rounded-lg border border-line bg-raised px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-mute">
          {league.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={league.logo} alt="" className="h-4 w-4 rounded-sm bg-white object-contain p-px" />
          ) : null}
          {league.name}
        </span>
        {e.isLive ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-live">
            <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> live{score ? ` · ${score}` : ""}
          </span>
        ) : e.beginAt ? (
          <span className="num text-[10px] text-up">{whenLabel(Number(e.beginAt))}</span>
        ) : null}
      </div>
      <div className="mt-1 truncate text-sm">{e.metadata.title}</div>
      {c ? (
        <div className="mt-2 flex gap-1.5">
          <SideButton s={c.left} title={c.title} color={c.left.color} />
          {c.draw ? <SideButton s={c.draw} title={c.title} color={null} /> : null}
          <SideButton s={c.right} title={c.title} color={c.right.color} />
        </div>
      ) : null}
    </li>
  );
}

export function RelatedStrip({ leagues, held, title }: { leagues: string[]; held: Set<string>; title?: string }) {
  const { events, scores, loading } = useRelatedEvents(leagues, held);
  if (leagues.length === 0) return null;
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="display text-lg font-semibold">{title ?? `More in ${leagues.slice(0, 3).map((l) => leagueMeta(l).name).join(" · ")}`}</h2>
        <span className="text-right text-xs text-mute">tap a side to buy · wallet asked for at that point</span>
      </div>
      {loading && events.length === 0 ? (
        <p className="text-xs text-mute">Finding games…</p>
      ) : events.length === 0 ? (
        <p className="text-xs text-mute">Nothing on right now in these leagues.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <Tile key={e.eventId} e={e} score={scores[e.eventId]?.score ?? null} />
          ))}
        </ul>
      )}
    </section>
  );
}
