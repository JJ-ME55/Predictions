"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useGameday } from "@/hooks/useGameday";
import { WalletMenu, short } from "./WalletMenu";
import { TotalsBar } from "./Totals";
import { GameCard } from "./GameCard";
import { GamesList } from "./GamesList";
import { TradeModal } from "./TradeModal";
import { Lockup, Mark } from "./Mark";
import { fmtUsd } from "@/lib/money";
import { getOwner, getServerOwner, setOwner, subscribe } from "@/lib/ownerStore";
import { getServerSession, getSession, subscribe as subscribeChaos } from "@/lib/chaosStore";
import { buildDeck, crestUrl, DEFAULT_LEAGUES, LEAGUE_META, SPORTS, sportOf } from "@/lib/chaos";
import { LeagueBadge } from "./LeagueBadge";
import { FavouritesSheet } from "./FavouritesSheet";
import { useSharedSlip } from "@/hooks/useSharedSlip";
import { openTrade } from "@/lib/tradeStore";
import type { PredictionEvent } from "@/lib/types";

/** What is live right now in the favourite leagues: a count and the crests of the first few, for the Chaos hero. */
function useLiveNow(leagues: readonly string[]) {
  return useQuery({
    queryKey: ["events", "*", "live"],
    queryFn: () => fetch("/api/events?filter=live").then((r) => r.json()).then((d) => (d.data ?? []) as PredictionEvent[]),
    staleTime: 15_000,
    refetchInterval: 30_000,
    select: (events) => {
      const deck = buildDeck(events, { leagues, skip: new Set() });
      const crests = deck
        .flatMap((c) => [crestUrl(c.league, c.left.abbr, c.left.imageUrl), crestUrl(c.league, c.right.abbr, c.right.imageUrl)])
        .filter((u): u is string => !!u)
        .slice(0, 8);
      return { count: deck.length, crests };
    },
  });
}

function ChaosHero({ live, crests }: { live: number | undefined; crests: string[] }) {
  return (
    <Link
      href="/chaos"
      className="sweep group relative block overflow-hidden rounded-xl border border-line bg-card transition-colors hover:border-line-strong"
    >
      <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(105deg, transparent 58%, rgba(232,236,242,0.04) 58%)" }} />
      <Mark size={220} className="pointer-events-none absolute -right-5 -top-8 opacity-[0.07]" />
      <div className="relative flex items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <div className="display text-4xl font-bold leading-none">Chaos mode</div>
          <div className="mt-1.5 text-sm text-dim">
            Swipe through {live != null && live > 0 ? <span className="num font-semibold text-live">{live} live {live === 1 ? "game" : "games"}</span> : "what's on"}. Right or left backs a side, up skips.
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {crests.length > 0 ? (
            <div className="hidden items-center sm:flex">
              {crests.map((u, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={u + i}
                  src={u}
                  alt=""
                  className="h-9 w-9 rounded-full border-2 border-card bg-raised object-contain p-0.5"
                  style={{ marginLeft: i === 0 ? 0 : -10 }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ))}
            </div>
          ) : null}
          <span className="display shrink-0 rounded-md bg-live px-5 py-2 text-2xl font-bold leading-none text-bg">Go</span>
        </div>
      </div>
    </Link>
  );
}

/** Sport tabs built from the favourites, with league chips under the chosen sport. */
function SportTabs({
  favourites,
  sport,
  league,
  onSport,
  onLeague,
  onEdit,
}: {
  favourites: readonly string[];
  sport: string | null;
  league: string | null;
  onSport: (s: string | null) => void;
  onLeague: (l: string | null) => void;
  onEdit: () => void;
}) {
  const pill = (on: boolean) =>
    `flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
      on ? "border-fg bg-fg text-bg" : "border-line bg-raised text-dim hover:text-fg"
    }`;
  const sports = SPORTS.filter((sp) => sp.leagues.some((l) => favourites.includes(l)));
  const chips = sport ? (SPORTS.find((sp) => sp.id === sport)?.leagues ?? []).filter((l) => favourites.includes(l)) : [];
  return (
    <div className="mt-5">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <button onClick={() => onSport(null)} className={pill(sport === null)}>
          All
        </button>
        {sports.map((sp) => (
          <button key={sp.id} onClick={() => onSport(sp.id)} className={pill(sport === sp.id)}>
            {sp.name}
          </button>
        ))}
        <button onClick={onEdit} className="flex h-9 shrink-0 items-center rounded-full border border-dashed border-line-strong px-3 text-xs text-dim hover:text-fg" title="Choose your leagues">
          + Leagues
        </button>
      </div>
      {chips.length > 1 ? (
        <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <button onClick={() => onLeague(null)} className={pill(league === null)}>
            All {SPORTS.find((sp) => sp.id === sport)?.name.toLowerCase()}
          </button>
          {chips.map((l) => (
            <button key={l} onClick={() => onLeague(l)} className={pill(league === l)}>
              {LEAGUE_META[l].logo || LEAGUE_META[l].short !== LEAGUE_META[l].name ? <LeagueBadge league={l} size={20} /> : null}
              {LEAGUE_META[l].name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The tape: every real fill on a live game, from Jupiter's public trades feed. */
function TapeStrip() {
  return (
    <Link href="/tape" className="group mt-2 flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-2.5 text-sm transition-colors hover:border-line-strong">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="live-dot h-2 w-2 shrink-0 rounded-full bg-live" />
        <span className="display whitespace-nowrap text-xl font-bold leading-none text-fg">The tape</span>
        <span className="truncate text-dim">real fills on live games, as they land</span>
      </span>
      <span className="shrink-0 text-dim group-hover:text-fg">→</span>
    </Link>
  );
}

export function Board() {
  const owner = useSyncExternalStore(subscribe, getOwner, getServerOwner);
  const { positions, scores, board } = useGameday(owner);
  const held = useMemo(() => new Set(board?.games.map((g) => g.eventId) ?? []), [board]);
  const session = useSyncExternalStore(subscribeChaos, getSession, getServerSession);
  // A share link for one pick opens the buy dialog on that side.
  useSharedSlip((legs, vs) => {
    const l = legs[0];
    openTrade({ kind: "buy", marketId: l.marketId, eventId: l.eventId, eventTitle: l.eventTitle, marketTitle: l.side, isYes: l.isYes, priceUsd: Math.round(l.price * 1e6), vs });
  });
  const favourites = session.leagues.length ? session.leagues : [...DEFAULT_LEAGUES];
  const liveNow = useLiveNow(favourites);
  const [sport, setSport] = useState<string | null>(null);
  const [league, setLeague] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const pickSport = (s: string | null) => {
    setSport(s);
    setLeague(null);
  };
  // A favourite dropped from the sheet while its tab is open falls back to "All".
  const sportLeagues = sport ? (SPORTS.find((sp) => sp.id === sport)?.leagues ?? []).filter((l) => favourites.includes(l)) : [];
  const leagues = league && favourites.includes(league) ? [league] : sport && sportLeagues.length ? sportLeagues : favourites;
  const title = league && favourites.includes(league) ? `${LEAGUE_META[league].name} on now` : sport && sportLeagues.length ? `${sportOf(sportLeagues[0])?.name} on now` : "On now";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6">
      <TradeModal />
      <header className="flex items-center justify-between gap-3">
        <h1 className="leading-none"><Lockup size={24} /></h1>
        <WalletMenu owner={owner} onOwner={setOwner} />
      </header>

      <div className="mt-4">
        <ChaosHero live={liveNow.data?.count} crests={liveNow.data?.crests ?? []} />
      </div>
      <TapeStrip />

      {owner ? (
        <section className="mt-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="display text-2xl font-bold leading-none">Your picks</h2>
            <span className="num text-xs text-mute">
              {short(owner)}
              {scores.dataUpdatedAt ? ` · scores ${new Date(scores.dataUpdatedAt).toLocaleTimeString()}` : ""}
            </span>
          </div>
          {positions.isPending ? (
            <p className="rounded-xl border border-line px-4 py-8 text-center text-sm text-dim">Loading positions…</p>
          ) : positions.error && !board ? (
            <div className="rounded-xl border border-line px-4 py-6 text-center text-sm text-dim">
              {positions.error.message}
              {!positions.isFetching ? (
                <button onClick={() => positions.refetch()} className="ml-3 h-8 rounded-lg border border-line-strong px-3 text-xs text-fg">
                  Try again
                </button>
              ) : null}
            </div>
          ) : board ? (
            <>
              {positions.error ? (
                <div className="mb-2 rounded-lg border border-line bg-raised px-3 py-1.5 text-xs text-dim">
                  {positions.error.message} Showing the last good data{positions.isFetching ? ", retrying…" : "."}
                </div>
              ) : null}
              {board.games.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-dim">
                  No open sports positions yet. Pick a side below, or play Chaos mode.
                </p>
              ) : (
                <>
                  <TotalsBar t={board.totals} />
                  <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {board.games.map((g) => (
                      <GameCard key={g.eventId} g={g} />
                    ))}
                  </div>
                </>
              )}
              {board.other.length > 0 ? (
                <details className="mt-3 rounded-xl border border-line bg-raised px-4 py-3">
                  <summary className="cursor-pointer text-sm text-dim">
                    {board.other.length} non-sports positions ·{" "}
                    <span className="num">{fmtUsd(board.other.reduce((s, p) => s + Number(p.sizeUsd) / 1e6, 0))} at risk</span>
                  </summary>
                  <ul className="mt-3 divide-y divide-line">
                    {board.other.map((p) => (
                      <li key={p.pubkey} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span className="truncate">
                          <span className={`num mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${p.isYes ? "bg-yes/15 text-yes" : "bg-no/15 text-no"}`}>{p.isYes ? "YES" : "NO"}</span>
                          {p.eventMetadata?.title} <span className="text-mute">· {p.marketMetadata?.title}</span>
                        </span>
                        <span className={`num shrink-0 ${Number(p.pnlUsd) >= 0 ? "text-win" : "text-loss"}`}>{fmtUsd(Number(p.pnlUsd) / 1e6, { sign: true })}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}

      <SportTabs favourites={favourites} sport={sport} league={league} onSport={pickSport} onLeague={setLeague} onEdit={() => setEditing(true)} />
      <GamesList leagues={leagues} held={held} title={title} />
      {editing || !session.onboarded ? <FavouritesSheet session={session} firstRun={!session.onboarded} onClose={() => setEditing(false)} /> : null}


      <footer className="mt-12 border-t border-line pt-4 text-[11px] leading-relaxed text-mute">
        Evens is a front end for Jupiter&apos;s prediction markets on Solana and never holds your funds or keys. Orders are filled by Jupiter&apos;s
        keeper after you sign, so the price can move before the fill. Not available from the US or South Korea, and not financial advice.{" "}
        <a href="/terms" className="underline underline-offset-2 hover:text-fg">
          Terms
        </a>
      </footer>
    </main>
  );
}
