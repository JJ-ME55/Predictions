"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useChaos } from "@/hooks/useChaos";
import { useSwipeOrders } from "@/hooks/useSwipeOrders";
import { estimateCombo, legFrom, makePick, sessionTotals, type Card, type Side } from "@/lib/chaos";
import { LeagueBadge } from "@/components/LeagueBadge";
import { FavouritesSheet } from "@/components/FavouritesSheet";
import { addPick, addSlipLeg, markSeen, resetDeck, spent, update } from "@/lib/chaosStore";
import { fmtUsd } from "@/lib/money";
import { SwipeCard, type Dir } from "./SwipeCard";
import { StakeSheet } from "./StakeSheet";
import { SessionDrawer } from "./SessionDrawer";
import { ComboSheet } from "./ComboSheet";
import { useSharedSlip } from "@/hooks/useSharedSlip";
import { clearSlip } from "@/lib/chaosStore";

export function ChaosFeed() {
  const { session, deck, scores, prices, liveCount, loading, error } = useChaos();
  const { place, canTrade, me } = useSwipeOrders();
  const [sheet, setSheet] = useState<"stake" | "session" | "leagues" | "combo" | null>(null);
  // A share link for a combo replaces the slip with its legs and opens it.
  useSharedSlip((legs) => {
    clearSlip();
    for (const l of legs) {
      addSlipLeg({ marketId: l.marketId, eventId: l.eventId, title: l.eventTitle, side: l.side, abbr: l.abbr, color: l.color, price: l.price, league: l.league });
    }
    update({ comboMode: true });
    setSheet("combo");
  });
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
      if (session.comboMode) {
        addSlipLeg(legFrom(card, side));
        const n = session.slip.filter((l) => l.eventId !== card.eventId).length + 1;
        say(`${side.abbr ?? side.name} added · ${n} ${n === 1 ? "leg" : "legs"}`);
        return true;
      }
      if (capped) {
        say(`Session cap ${fmtUsd(session.cap)} reached`);
        return false;
      }
      if (live) place(card, side, session.stake);
      else addPick(makePick(card, side, session.stake, "demo"));
      say(`${live ? "Buying" : "Picked"} ${side.abbr ?? side.name} · ${fmtUsd(session.stake)} → ${fmtUsd(side.payoutFor(session.stake))}`);
      return true;
    },
    [capped, live, place, session.cap, session.stake, session.comboMode, session.slip, say],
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
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={() => setSheet("leagues")}
            className="flex h-8 min-w-0 items-center gap-1 rounded-full border border-line pl-1.5 pr-2.5 text-[11px] text-dim"
            title="Choose leagues"
          >
            {session.allSports ? (
              <span className="px-1 text-live">all · {liveCount} live</span>
            ) : (
              <>
                <span className="flex -space-x-1.5">
                  {session.leagues.slice(0, 5).map((l) => (
                    <LeagueBadge key={l} league={l} size={20} className="border border-card" />
                  ))}
                </span>
                <span className="num whitespace-nowrap">{session.leagues.length} ▾</span>
              </>
            )}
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
            onClick={() => update({ comboMode: !session.comboMode })}
            className={`num h-8 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold ${
              session.comboMode ? "border-live bg-live-dim text-live" : "border-line-strong bg-raised text-fg"
            }`}
            title="Combo mode: swipes build a slip instead of placing single picks"
          >
            Combo slip{session.comboMode && session.slip.length ? ` · ${session.slip.length}` : ""}
          </button>
          <Link href="/tape" className="num flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs text-dim hover:text-fg" title="The tape: every real fill on a live game, as it lands">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-live" />
            Tape
          </Link>
          <Link
            href="/"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-dim hover:text-fg"
            aria-label="Exit chaos mode"
            title="Back to the board"
          >
            ✕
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
                  Every live game, any sport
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
                    onStake={(v) => update({ stake: v })}
                    onSettings={() => setSheet("stake")}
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

      {session.comboMode ? (
        <button
          onClick={() => setSheet("combo")}
          className="mx-auto mb-2 flex w-[calc(100%-2rem)] max-w-md items-center justify-between gap-3 rounded-2xl border border-line-strong bg-raised px-4 py-2.5 text-left"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="num shrink-0 text-[11px] font-semibold uppercase tracking-wider text-dim">Slip</span>
            {session.slip.length === 0 ? (
              <span className="truncate text-xs text-dim">swipe to add legs</span>
            ) : (
              <span className="flex min-w-0 gap-1 overflow-hidden">
                {session.slip.map((l) => (
                  <span key={l.marketId} className="num shrink-0 rounded border bg-bg px-1.5 py-0.5 text-[11px] font-bold text-fg" style={{ borderColor: l.color ?? "var(--line-strong)" }}>
                    {l.abbr ?? l.side}
                  </span>
                ))}
              </span>
            )}
          </span>
          <span className="num shrink-0 text-xs text-fg">
            {session.slip.length >= 2 ? (
              <>
                {fmtUsd(session.stake)} → <span className="font-semibold text-fg">~{fmtUsd(estimateCombo(session.slip, session.stake))}</span>
              </>
            ) : (
              <span className="text-mute">{session.slip.length === 1 ? "1 more leg" : ""}</span>
            )}{" "}
            ›
          </span>
        </button>
      ) : null}

      <footer className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-6 pb-5 pt-1">
        <button
          onClick={() => top && !nudge && setNudge("left")}
          disabled={!top}
          className="h-14 w-14 rounded-full border bg-raised text-lg font-black text-fg disabled:opacity-30"
          style={{ borderColor: top?.left.color ?? "var(--line-strong)" }}
          aria-label="Pick left side"
        >
          ←
        </button>
        <button
          onClick={() => top && !nudge && setNudge("up")}
          disabled={!top}
          className="h-11 rounded-full border border-line-strong px-4 text-xs font-semibold text-dim hover:text-fg disabled:opacity-30"
          aria-label="Skip this game"
        >
          ↑ Skip game
        </button>
        <button
          onClick={() => top && !nudge && setNudge("right")}
          disabled={!top}
          className="h-14 w-14 rounded-full border bg-raised text-lg font-black text-fg disabled:opacity-30"
          style={{ borderColor: top?.right.color ?? "var(--line-strong)" }}
          aria-label="Pick right side"
        >
          →
        </button>
      </footer>

      {sheet === "leagues" || !session.onboarded ? (
        <FavouritesSheet session={session} liveCount={liveCount} firstRun={!session.onboarded} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === "combo" ? <ComboSheet session={session} onClose={() => setSheet(null)} /> : null}
      {sheet === "stake" ? <StakeSheet session={session} canTrade={canTrade} onClose={() => setSheet(null)} /> : null}
      {sheet === "session" ? <SessionDrawer session={session} prices={prices} me={me} onClose={() => setSheet(null)} /> : null}
    </main>
  );
}
