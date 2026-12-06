"use client";

import { useRelatedEvents } from "@/hooks/useGameday";
import { cardFor, crestUrl, sideLabel, whenLabel, type Card, type Side } from "@/lib/chaos";
import { openTrade } from "@/lib/tradeStore";
import { SideButton, Ticket, TicketHeader } from "./Ticket";

function buy(c: Card, s: Side) {
  openTrade({ kind: "buy", marketId: s.marketId, eventId: c.eventId, eventTitle: c.title, marketTitle: s.name, isYes: true, priceUsd: s.price * 1e6 });
}

/** Live and upcoming games in the chosen leagues as ticket rows with a price per side. */
export function GamesList({ leagues, held, title }: { leagues: string[]; held: Set<string>; title: string }) {
  const { events, scores, loading } = useRelatedEvents(leagues, held);
  const cards = events.map((e) => ({ e, c: cardFor(e) })).filter((x): x is { e: (typeof events)[number]; c: Card } => x.c !== null);
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="display text-3xl font-bold leading-none">{title}</h2>
        <span className="text-xs text-mute">tap a side to buy</span>
      </div>
      {loading && cards.length === 0 ? (
        <p className="text-sm text-mute">Finding games…</p>
      ) : cards.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-mute">Nothing on right now here.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {cards.map(({ e, c }) => (
            <li key={c.eventId}>
              <Ticket
                left={c.left.color}
                right={c.right.color}
                crests={[crestUrl(c.league, c.left.abbr, c.left.imageUrl), crestUrl(c.league, c.right.abbr, c.right.imageUrl)]}
                live={c.isLive}
              >
                <TicketHeader
                  league={c.league}
                  title={c.title}
                  live={c.isLive}
                  score={scores[e.eventId]?.score ?? null}
                  when={c.isLive ? null : whenLabel(c.beginAt)}
                />
                <div className="mt-3 flex gap-2">
                  <SideButton label={sideLabel(c.league, c.left.name, c.left.abbr)} cents={Math.round(c.left.price * 100)} color={c.left.color} onClick={() => buy(c, c.left)} title={`Buy ${c.left.name} to win`} />
                  {c.draw ? <SideButton label="Draw" cents={Math.round(c.draw.price * 100)} color={null} onClick={() => buy(c, c.draw!)} title="Buy the draw" /> : null}
                  <SideButton label={sideLabel(c.league, c.right.name, c.right.abbr)} cents={Math.round(c.right.price * 100)} color={c.right.color} onClick={() => buy(c, c.right)} title={`Buy ${c.right.name} to win`} />
                </div>
              </Ticket>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
