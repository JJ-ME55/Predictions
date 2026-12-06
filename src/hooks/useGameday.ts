"use client";

import { useMemo } from "react";
import { useQuery, useQueries } from "@tanstack/react-query";
import type { GameScore, Position, PredictionEvent } from "@/lib/types";
import { groupByGame, leaguesHeld, totals } from "@/lib/gameday";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    const msg =
      r.status === 429
        ? "Jupiter is rate-limiting requests right now."
        : r.status >= 500
          ? "Jupiter's API is having trouble."
          : (body?.message ?? body?.error ?? `Request failed (${r.status})`);
    throw new ApiError(msg, r.status);
  }
  return r.json();
}

// Retry transient failures with backoff; give up fast on bad input.
const transient = {
  retry: (count: number, err: Error) => count < 3 && (!(err instanceof ApiError) || err.status === 429 || err.status >= 500),
  retryDelay: (attempt: number) => Math.min(1500 * 2 ** attempt, 8000),
};

export function usePositions(owner: string | null) {
  return useQuery({
    queryKey: ["positions", owner],
    queryFn: () => getJson<{ data: Position[] }>(`/api/positions?owner=${owner}`).then((d) => d.data),
    enabled: !!owner,
    refetchInterval: 30_000,
    staleTime: 15_000,
    ...transient,
  });
}

export function useScores(eventIds: string[]) {
  const key = eventIds.slice().sort().join(",");
  return useQuery({
    queryKey: ["scores", key],
    queryFn: async () => {
      const d = await getJson<{ data: GameScore[] }>(`/api/scores?eventIds=${key}`);
      const map: Record<string, GameScore> = {};
      for (const s of d.data ?? []) map[s.eventId] = s;
      return map;
    },
    enabled: eventIds.length > 0,
    refetchInterval: 15_000,
    staleTime: 8_000,
    ...transient,
  });
}

/** Everything the board needs, derived from one wallet. */
export function useGameday(owner: string | null) {
  const positions = usePositions(owner);
  const sportsEventIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of positions.data ?? []) {
      if (p.eventMetadata?.category === "sports" && !p.claimed) ids.add(p.eventId);
    }
    return [...ids];
  }, [positions.data]);
  const scores = useScores(sportsEventIds);

  const board = useMemo(() => {
    if (!positions.data) return null;
    const { games, other } = groupByGame(positions.data, scores.data ?? {});
    return { games, other, totals: totals(games), leagues: leaguesHeld(games) };
  }, [positions.data, scores.data]);

  return { positions, scores, board };
}

/** Discovery: live and upcoming events in the given leagues, live first, soonest to end on top. */
/**
 * Games to list for a set of leagues. One or two leagues fetch per league; a longer
 * list (the favourites) uses the all-sports live and upcoming pages and filters,
 * so a board with ten favourites is two calls, not twenty.
 */
export function useRelatedEvents(leagues: string[], heldEventIds: Set<string>) {
  const perLeague = leagues.length > 0 && leagues.length <= 2;
  const leagueKey = leagues.join(",");
  const queries = useQueries({
    queries: perLeague
      ? leagues.flatMap((sub) =>
          (["live", "upcoming"] as const).map((filter) => ({
            queryKey: ["events", sub, filter],
            queryFn: () => getJson<{ data: PredictionEvent[] }>(`/api/events?subcategory=${sub}&filter=${filter}`).then((d) => d.data ?? []),
            staleTime: 60_000,
            refetchInterval: 90_000,
          })),
        )
      : [
          {
            queryKey: ["events", "*", "live"],
            queryFn: () => getJson<{ data: PredictionEvent[] }>("/api/events?filter=live").then((d) => d.data ?? []),
            staleTime: 15_000,
            refetchInterval: 30_000,
          },
          {
            queryKey: ["events", "*", "upcoming"],
            queryFn: () => getJson<{ data: PredictionEvent[] }>("/api/events?filter=upcoming&end=100").then((d) => d.data ?? []),
            staleTime: 60_000,
            refetchInterval: 90_000,
          },
        ],
  });
  const events = useMemo(() => {
    const seen = new Set<string>();
    const want = new Set(leagues);
    const out: PredictionEvent[] = [];
    for (const q of queries) {
      for (const e of q.data ?? []) {
        if (heldEventIds.has(e.eventId) || seen.has(e.eventId) || !e.beginAt) continue;
        if (!perLeague && want.size > 0 && !want.has(e.subcategory)) continue;
        seen.add(e.eventId);
        out.push(e);
      }
    }
    const close = (e: PredictionEvent) => {
      const v = e.metadata.closeTime;
      const n = typeof v === "number" ? v : Number(v) || Date.parse(String(v)) / 1000;
      return Number.isFinite(n) ? n : Infinity;
    };
    out.sort((a, b) => Number(b.isLive) - Number(a.isLive) || close(a) - close(b) || Number(a.beginAt) - Number(b.beginAt));
    return out.slice(0, 24);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries, heldEventIds, leagueKey]);
  const scores = useScores(events.filter((e) => e.isLive).map((e) => e.eventId));
  return { events, scores: scores.data ?? {}, loading: queries.some((q) => q.isPending) };
}

export function useEventMarkets(eventId: string | null) {
  return useQuery({
    queryKey: ["event", eventId],
    queryFn: () => getJson<PredictionEvent>(`/api/event/${eventId}`),
    enabled: !!eventId,
    staleTime: 30_000,
  });
}
