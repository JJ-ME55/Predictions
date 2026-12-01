"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useChaos } from "@/hooks/useChaos";
import { useSwipeOrders } from "@/hooks/useSwipeOrders";
import { makePick, sessionTotals, type Card, type Side } from "@/lib/chaos";
import { addPick, markSeen, resetDeck, spent, update } from "@/lib/chaosStore";
import { fmtUsd } from "@/lib/money";
import { SwipeCard, type Dir } from "./SwipeCard";
import { StakeSheet } from "./StakeSheet";
import { SessionDrawer } from "./SessionDrawer";

export function ChaosFeed() {
  const { session, deck, scores, prices, liveCount, loading, error } = useChaos();
  const { place, canTrade, me } = useSwipeOrders();
  const [sheet, setSheet] = useState<"stake" | "session" | null>(null);
  const [nudge, setNudge] = useState<Dir | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const top = deck[0];
  const live = canTrade && session.armed;
  const used = spent(session);
  const capped = used + session.stake > session.cap;
  const t = sessionTotals(session.picks, prices);

  const say = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((cur) => (cur === m ? null : cur)), 1800);
  }, []);

  const pick = useCallback(
    (card: Card, side: Side) => {
      if (capped) {
        say(`Session cap ${fmtUsd(session.cap)} reached`);
        return false;
      }
      if (live) place(card, side, session.stake);
      else addPick(makePick(card, side, session.stake, "demo"));
      say(`${live ? "Buying" : "Picked"} ${side.abbr ?? side.name} · ${fmtUsd(session.stake)} → ${fmtUsd(side.payoutFor(session.stake))}`);
      return true;
    },
    [capped, live, place, session.cap, session.stake, say],
  );

  // Called after the card has animated out.
  const onSwipe = useCallback(
    (dir: Dir) => {
      setNudge(null);
      if (!top) return;
      if (dir === "up") markSeen(top.eventId);
      else if (!pick(top, dir === "left" ? top.left : top.right)) markSeen(top.eventId);
    },
    [top, pick],
  );

  const onDraw = useCallback(() => {
    if (!top?.draw) return;
    if (pick(top, top.draw)) setNudge("up");
  }, [top, pick]);

  // Keyboard for desktop demos.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet || !top || nudge) return;
      if (e.key === "ArrowLeft") setNudge("left");
      else if (e.key === "ArrowRight") setNudge("right");
      else if (e.key === "ArrowUp" || e.key === " ") {
        e.preventDefault();
        setNudge("up");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, top, nudge]);

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <h1 className="display whitespace-nowrap text-xl font-bold leading-none sm:text-2xl">
            Chaos <span className="text-live">mode</span>
          </h1>
          <button
            onClick={() => update({ allSports: !session.allSports })}
            className={`h-7 whitespace-nowrap rounded-full border px-2.5 text-[11px] ${session.allSports ? "border-live text-live" : "border-line text-dim"}`}
            title="Feed leagues: NBA, EPL, UCL, NFL, NHL"
          >
            {session.allSports ? `all · ${liveCount} live` : "5 leagues"}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSheet("session")}
            className={`num h-8 whitespace-nowrap rounded-lg border px-2.5 text-xs ${t.pnl > 0 ? "border-win/50 text-win" : t.pnl < 0 ? "border-loss/50 text-loss" : "border-line text-dim"}`}
          >
            {t.picks} · {fmtUsd(t.pnl, { sign: true })}
          </button>
          <button
            onClick={() => setSheet("stake")}
            className={`num h-8 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold ${live ? "border-loss bg-loss/15 text-loss" : "border-line-strong bg-raised text-fg"}`}
          >
            {fmtUsd(session.stake)} {live ? "LIVE" : "demo"}
          </button>
          <Link href="/" className="hidden h-8 rounded-lg border border-line px-2.5 text-xs leading-8 text-dim hover:text-fg sm:block">
            Board
          </Link>
        </div>
      </header>

      <section className="relative mx-auto w-full max-w-md flex-1 px-4 pb-2">
        {loading && deck.length === 0 ? (
          <div className="absolute inset-4 flex items-center justify-center rounded-3xl border border-line text-dim">Finding games…</div>
        ) : error && deck.length === 0 ? (
          <div className="absolute inset-4 flex items-center justify-center rounded-3xl border border-loss/40 px-6 text-center text-sm text-loss">
            {error.message}
          </div>
        ) : deck.length === 0 ? (
          <div className="absolute inset-4 flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line-strong px-6 text-center text-dim">
            <span>You&apos;ve seen every game that&apos;s on.</span>
            <div className="flex gap-2">
              <button onClick={resetDeck} className="h-9 rounded-lg border border-line-strong px-3 text-xs text-fg">
                Start over
              </button>
              {!session.allSports ? (
                <button onClick={() => update({ allSports: true })} className="h-9 rounded-lg border border-line-strong px-3 text-xs text-fg">
                  Show all sports
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          deck
            .slice(0, 3)
            .reverse()
            .map((c, i, arr) => {
              const depth = arr.length - 1 - i; // 0 = top
              return (
                <div
                  key={c.eventId}
                  className="absolute inset-4"
                  style={{
                    transform: `translateY(${depth * 10}px) scale(${1 - depth * 0.04})`,
                    transition: "transform 260ms",
                    zIndex: 10 - depth,
                  }}
                >
                  <SwipeCard
                    card={c}
                    score={scores[c.eventId] ?? null}
                    stake={session.stake}
                    onSwipe={onSwipe}
                    onDraw={onDraw}
                    interactive={depth === 0}
                    armedLive={live}
                    nudge={depth === 0 ? nudge : null}
                  />
                </div>
              );
            })
        )}

        {toast ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
            <span className="num rounded-full border border-line-strong bg-raised/95 px-4 py-2 text-sm text-fg shadow-xl">{toast}</span>
          </div>
        ) : null}
      </section>

      <footer className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-6 pb-5 pt-1">
        <button
          onClick={() => top && !nudge && setNudge("left")}
          disabled={!top}
          className="h-14 w-14 rounded-full border-2 text-lg font-black disabled:opacity-30"
          style={{ borderColor: top?.left.color ?? "var(--line-strong)", color: top?.left.color ?? "var(--fg)" }}
          aria-label="Pick left side"
        >
          ←
        </button>
        <button
          onClick={() => top && !nudge && setNudge("up")}
          disabled={!top}
          className="h-11 w-11 rounded-full border border-line-strong text-dim disabled:opacity-30"
          aria-label="Skip"
        >
          ↑
        </button>
        <button
          onClick={() => top && !nudge && setNudge("right")}
          disabled={!top}
          className="h-14 w-14 rounded-full border-2 text-lg font-black disabled:opacity-30"
          style={{ borderColor: top?.right.color ?? "var(--line-strong)", color: top?.right.color ?? "var(--fg)" }}
          aria-label="Pick right side"
        >
          →
        </button>
      </footer>

      {sheet === "stake" ? <StakeSheet session={session} canTrade={canTrade} onClose={() => setSheet(null)} /> : null}
      {sheet === "session" ? <SessionDrawer session={session} prices={prices} me={me} onClose={() => setSheet(null)} /> : null}
    </main>
  );
}
