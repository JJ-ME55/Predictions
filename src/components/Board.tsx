"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useGameday } from "@/hooks/useGameday";
import { WalletBar, short } from "./WalletBar";
import { TotalsBar } from "./Totals";
import { GameCard } from "./GameCard";
import { RelatedStrip } from "./RelatedStrip";
import { TradeModal } from "./TradeModal";
import { fmtUsd } from "@/lib/money";
import { getOwner, getServerOwner, setOwner, subscribe } from "@/lib/ownerStore";
import { FEED_LEAGUES } from "@/lib/chaos";

export function Board() {
  const owner = useSyncExternalStore(subscribe, getOwner, getServerOwner);

  const { positions, scores, board } = useGameday(owner);
  const held = useMemo(() => new Set(board?.games.map((g) => g.eventId) ?? []), [board]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <TradeModal />
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-4xl font-bold leading-none">
            Game <span className="text-live">Day</span>
          </h1>
          <p className="mt-1 text-sm text-dim">
            Every sports position a wallet holds, next to the score. Buy, sell and claim from the card. Built on Jupiter Prediction markets on Solana.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Link
            href="/chaos"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-live/60 bg-live-dim px-3 text-sm font-semibold text-live hover:bg-live/25"
          >
            <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> Chaos mode →
          </Link>
          <WalletBar owner={owner} onOwner={setOwner} />
        </div>
      </header>

      {!owner ? (
        <>
          <RelatedStrip leagues={[...FEED_LEAGUES]} held={held} title="On now" />
          <p className="mt-6 rounded-xl border border-dashed border-line px-5 py-4 text-center text-xs text-mute">
            Connect a wallet, paste an address, or pick a fan in a live game to see positions next to the score.
          </p>
        </>
      ) : positions.isPending ? (
        <div className="rounded-xl border border-line px-6 py-14 text-center text-dim">Loading positions for {short(owner)}…</div>
      ) : positions.error && !board ? (
        <div className="rounded-xl border border-up/40 px-6 py-10 text-center text-up">
          {positions.error.message}
          <div className="mt-2 text-xs text-mute">
            {positions.isFetching ? "Retrying…" : "It usually clears in a few seconds. Jupiter also blocks US and South Korea IPs."}
          </div>
          {!positions.isFetching ? (
            <button onClick={() => positions.refetch()} className="mt-3 h-8 rounded-lg border border-line-strong px-3 text-xs text-fg">
              Try again
            </button>
          ) : null}
        </div>
      ) : board ? (
        <>
          {positions.error ? (
            <div className="mb-2 rounded-lg border border-up/40 bg-up-dim px-3 py-1.5 text-xs text-up">
              {positions.error.message} Showing the last good data{positions.isFetching ? ", retrying…" : "."}
            </div>
          ) : null}
          <TotalsBar t={board.totals} />
          <div className="mt-2 flex items-center justify-between text-[11px] text-mute">
            <span className="num">{short(owner)} · {board.games.length} games · {board.other.length} non-sports positions</span>
            <span>
              scores {scores.isFetching ? "updating…" : scores.dataUpdatedAt ? `as of ${new Date(scores.dataUpdatedAt).toLocaleTimeString()}` : "—"}
            </span>
          </div>

          {board.games.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-line px-6 py-6 text-center text-sm text-dim">
              No open sports positions in this wallet yet. Pick a side below or try Chaos mode.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
              {board.games.map((g) => (
                <GameCard key={g.eventId} g={g} />
              ))}
            </div>
          )}

          <RelatedStrip leagues={board.leagues.length ? board.leagues : [...FEED_LEAGUES]} held={held} title={board.leagues.length ? undefined : "On now"} />

          {board.other.length > 0 ? (
            <details className="mt-8 rounded-xl border border-line bg-raised px-4 py-3">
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

      <footer className="mt-12 border-t border-line pt-4 text-[11px] leading-relaxed text-mute">
        Trades are market orders filled by Jupiter&apos;s keeper after you sign; prices can move before the fill. Jupiter&apos;s
        Prediction API is not available from the United States or South Korea. Nothing here is financial advice. Game Day
        never holds funds or keys.{" "}
        <a href="/terms" className="underline underline-offset-2 hover:text-fg">
          Terms
        </a>
      </footer>
    </main>
  );
}
