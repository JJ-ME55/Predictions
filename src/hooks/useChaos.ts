"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useQueries } from "@tanstack/react-query";
import type { PredictionEvent } from "@/lib/types";
import { buildDeck, FEED_LEAGUES, type Card } from "@/lib/chaos";
import { getServerSession, getSession, subscribe } from "@/lib/chaosStore";
import { useScores } from "./useGameday";

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Request failed (${r.status})`);
  return r.json();
}

/**
 * The deck: every live game across all sports (one call), plus upcoming games in the
 * five feed leagues so the deck never runs dry. Filtered to the feed leagues unless
 * the session has "all sports" on.
 */
export function useChaos() {
  const session = useSyncExternalStore(subscribe, getSession, getServerSession);

  const queries = useQueries({
    queries: [
      {
        queryKey: ["events", "*", "live"],
        queryFn: () => getJson<{ data: PredictionEvent[] }>("/api/events?filter=live").then((d) => d.data ?? []),
        staleTime: 15_000,
        refetchInterval: 20_000,
      },
      ...FEED_LEAGUES.map((sub) => ({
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
    const leagues = session.allSports ? [] : session.leagues.length ? session.leagues : FEED_LEAGUES;
    return buildDeck(events, { leagues, skip: seen });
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
    loading: queries[0].isPending,
    error: queries[0].error,
  };
}
