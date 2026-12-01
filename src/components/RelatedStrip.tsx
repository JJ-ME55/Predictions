"use client";

import { useRelatedEvents } from "@/hooks/useGameday";
import { fmtUsd } from "@/lib/money";

export function RelatedStrip({ leagues, held }: { leagues: string[]; held: Set<string> }) {
  const { events, loading } = useRelatedEvents(leagues, held);
  if (leagues.length === 0) return null;
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="display text-lg font-semibold">More in {leagues.slice(0, 3).map((l) => l.toUpperCase()).join(" · ")}</h2>
        <span className="text-xs text-mute">live and upcoming games you don&apos;t hold yet</span>
      </div>
      {loading && events.length === 0 ? (
        <p className="text-xs text-mute">Finding games…</p>
      ) : events.length === 0 ? (
        <p className="text-xs text-mute">Nothing else on right now in these leagues.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => {
            const fav = e.markets?.slice().sort((a, b) => b.pricing.buyYesPriceUsd - a.pricing.buyYesPriceUsd)[0];
            return (
              <li key={e.eventId} className="rounded-lg border border-line bg-raised px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-mute">{e.subcategory}</span>
                  {e.isLive ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-live">
                      <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> live
                    </span>
                  ) : e.beginAt ? (
                    <span className="num text-[10px] text-up">
                      {new Date(Number(e.beginAt) * 1000).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 truncate text-sm">{e.metadata.title}</div>
                <div className="num mt-1 text-[11px] text-mute">
                  {fav ? <>{fav.team?.name ?? fav.title} {Math.round(fav.pricing.buyYesPriceUsd / 1e4)}¢ · </> : null}
                  vol {fmtUsd(Number(e.volumeUsd) / 1e6, { compact: true })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
