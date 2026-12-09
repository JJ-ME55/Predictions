import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { loadTape, ago } from "@/lib/tape";
import { leagueMeta } from "@/lib/leagues";
import { shortKey } from "@/lib/receipt";
import { fmtUsd } from "@/lib/money";
import { Lockup } from "@/components/Mark";
import { LeagueBadge } from "@/components/LeagueBadge";
import { Refresh } from "@/components/Refresh";

// The tape: every real fill on a live sports game, as it lands. Each row is a wallet, a pick and
// a stake from Jupiter's public trades feed; the wallet opens on the board and the pick opens as a
// receipt the share page verifies against the index. Rendered fresh on every open, never prerendered.

export const instant = false;

export const metadata: Metadata = {
  title: "The tape · Evens",
  description: "Every real fill on a live game, as it lands. Jupiter prediction markets on Solana.",
  openGraph: { title: "The tape · Evens", description: "Every real fill on a live game, as it lands.", type: "website", images: [{ url: "/tape/card", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "The tape · Evens", description: "Every real fill on a live game, as it lands.", images: ["/tape/card"] },
};

export default async function TapePage() {
  await connection(); // request time: the feed is live, never prerendered
  const tape = await loadTape();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 pb-12 pt-5">
      <Refresh everyMs={10_000} />
      <header className="flex items-center justify-between">
        <Link href="/" className="leading-none">
          <Lockup size={22} />
        </Link>
        <span className="text-[11px] uppercase tracking-widest text-mute">The tape</span>
      </header>

      <section className="mt-6">
        <h1 className="display text-4xl font-bold leading-none">Fills on live games</h1>
        <p className="mt-2 text-sm text-dim">
          {tape.unavailable ? "Jupiter's feed is unavailable right now." : `${tape.liveGames} games on now. Every row is a real order the keeper filled on-chain, newest first.`}
        </p>
      </section>

      {tape.rows.length === 0 && !tape.unavailable ? (
        <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-3 text-center text-sm text-dim">Nothing filled on a live game in the last few minutes.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line-strong bg-card">
          {tape.rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3">
              <LeagueBadge league={r.league} size={28} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-fg">
                  <Link href={`/?w=${r.owner}`} className="num text-dim hover:underline">
                    {shortKey(r.owner)}
                  </Link>{" "}
                  backed <span className="font-semibold">{r.pick}</span> at {Math.round(r.price * 100)}¢
                </div>
                <div className="truncate text-[11px] text-mute">
                  {leagueMeta(r.league).name} · {r.game} · <span className="text-live">live</span>
                  {r.vs ? (
                    <>
                      {" · "}
                      <Link href={r.vs} className="text-dim underline hover:text-fg">
                        head to head
                      </Link>
                    </>
                  ) : null}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="num text-sm font-semibold text-fg">{fmtUsd(r.amountUsd)}</div>
                <div className="num text-[11px] text-mute">{ago(r.at, tape.now)} ago</div>
              </div>
              <Link href={r.share} className="display shrink-0 rounded-lg border border-line-strong px-2.5 py-1.5 text-sm font-bold text-fg hover:border-live hover:text-live">
                Receipt
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-center text-[11px] leading-relaxed text-mute">
        From Jupiter&apos;s public trades feed. Open a wallet to see its board, a receipt to back or fade the pick from your own wallet, from $5, or head to head where two wallets are on the same game. Not available from the US or South Korea, and not financial advice.
      </p>
    </main>
  );
}
