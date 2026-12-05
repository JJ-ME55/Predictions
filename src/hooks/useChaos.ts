"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useQueries } from "@tanstack/react-query";
import type { PredictionEvent } from "@/lib/types";
import { buildDeck, DEFAULT_LEAGUES, type Card } from "@/lib/chaos";
import { getServerSession, getSession, subscribe } from "@/lib/chaosStore";
import { useScores } from "./useGameday";

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Request failed (${r.status})`);
  return r.json();
}

/** Per-league upcoming fetches are capped so a long favourites list does not hammer Jupiter. */
const PER_LEAGUE_CAP = 6;

/**
 * The deck: every live game across all sports and the biggest upcoming games across all
 * sports (two calls), plus upcoming games in the favourite leagues so a small league
 * never runs dry. Filtered to the favourites unless the session has "all sports" on.
 */
export function useChaos() {
  const session = useSyncExternalStore(subscribe, getSession, getServerSession);
  const favourites = session.leagues.length ? session.leagues : [...DEFAULT_LEAGUES];

  const queries = useQueries({
    queries: [
      {
        queryKey: ["events", "*", "live"],
        queryFn: () => getJson<{ data: PredictionEvent[] }>("/api/events?filter=live").then((d) => d.data ?? []),
        staleTime: 15_000,
        refetchInterval: 20_000,
      },
      {
        queryKey: ["events", "*", "upcoming"],
        queryFn: () => getJson<{ data: PredictionEvent[] }>("/api/events?filter=upcoming&end=100").then((d) => d.data ?? []),
        staleTime: 60_000,
        refetchInterval: 90_000,
      },
      ...favourites.slice(0, PER_LEAGUE_CAP).map((sub) => ({
        queryKey: ["events", sub, "upcoming"],
        queryFn: () => getJson<{ data: PredictionEvent[] }>(`/api/events?subcategory=${sub}&filter=upcoming`).then((d) => d.data ?? []),
        staleTime: 60_000,
        refetchInterval: 90_000,
      })),
    ],
  });

  const events = useMemo(() => queries.flatMap((q) => q.data ?? []), [queries]);
  const seen = useMemo(() => new Set(session.seen), [session.seen]);
  const deck: Card[] = useMemo(() => {
    const leagues = session.allSports ? [] : favourites;
    return buildDeck(events, { leagues, skip: seen });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, session.allSports, session.leagues, seen]);

  // Scores for the top of the deck only; the rest is not on screen.
  const scores = useScores(deck.slice(0, 4).filter((c) => c.isLive).map((c) => c.eventId));

  /** Latest buy price per market, so demo picks are marked to market. */
  const prices = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of events) for (const mk of e.markets ?? []) m.set(mk.marketId, Number(mk.pricing.buyYesPriceUsd) / 1e6);
    return m;
  }, [events]);

  const liveCount = useMemo(() => buildDeck(events, { leagues: [], skip: new Set() }).filter((c) => c.isLive).length, [events]);

  return {
    session,
    deck,
    scores: scores.data ?? {},
    prices,
    liveCount,
    // Loading until the live page and the all-sports upcoming page are both in, so an
    // empty live list never flashes "seen every game" before the fixtures arrive.
    loading: queries[0].isPending || queries[1].isPending,
    error: queries[0].error,
  };
}
