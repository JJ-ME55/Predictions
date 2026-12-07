import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isPubkey, jupGet } from "@/lib/jup";
import { checkTx, isSignature, positionsFor, shortKey, type TxCheck } from "@/lib/receipt";
import { sideLabel } from "@/lib/gameday";
import { cleanTitle, leagueMeta } from "@/lib/leagues";
import { cents, fmtUsd, usd } from "@/lib/money";
import type { GameScore, Position, PredictionEvent } from "@/lib/types";
import { Lockup } from "@/components/Mark";
import { Refresh } from "@/components/Refresh";
import { ShareButton } from "@/components/ShareButton";

// Two wallets on one game, each with its own real position, next to the live score.
// Both come straight from Jupiter's positions index; nothing here is estimated.

export const instant = false;

type Props = PageProps<"/vs/[eventId]">;

function first(v: string | string[] | undefined): string | null {
  return Array.isArray(v) ? v[0] ?? null : v ?? null;
}

async function loadEvent(id: string): Promise<PredictionEvent | null> {
  const r = await jupGet(`/events/${id}`, 30_000);
  if (r.status !== 200 || !r.body || typeof r.body !== "object") return null;
  const body = r.body as { data?: PredictionEvent } & PredictionEvent;
  return body.data ?? body;
}

async function loadScore(id: string): Promise<GameScore | null> {
  const r = await jupGet(`/events/scores?eventIds=${id}`, 10_000);
  if (r.status !== 200) return null;
  return ((r.body as { data?: GameScore[] }).data ?? [])[0] ?? null;
}

/** A wallet's open positions on this event, or undefined when the index could not be read. */
async function onEvent(owner: string | null, eventId: string): Promise<Position[] | undefined> {
  if (!owner) return [];
  const all = await positionsFor(owner);
  return all?.filter((p) => p.eventId === eventId);
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { eventId } = await params;
  const q = await searchParams;
  const e = await loadEvent(eventId);
  const title = e ? `${cleanTitle(e.subcategory, e.metadata.title)} · head to head · Evens` : "Head to head · Evens";
  const description = "Two wallets, one game. Real positions on Jupiter's prediction markets, each filled from its own wallet.";
  const a = first(q.a);
  const b = first(q.b);
  const ta = first(q.ta);
  const tb = first(q.tb);
  const card = `/vs/${eventId}/card?${new URLSearchParams({ ...(a ? { a } : {}), ...(b ? { b } : {}), ...(ta ? { ta } : {}), ...(tb ? { tb } : {}) })}`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: [{ url: card, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

/** The fill in the link, checked on an RPC: confirmed, succeeded, signed by this wallet. */
async function fillFor(owner: string | null, sig: string | null): Promise<TxCheck | null> {
  return owner && isSignature(sig) ? checkTx(sig, owner) : null;
}

function Column({ label, owner, positions, resolved, fill, sig }: { label: string; owner: string | null; positions: Position[] | undefined; resolved: boolean; fill: TxCheck | null; sig: string | null }) {
  const open = (positions ?? []).filter((p) => !p.claimed);
  return (
    <section className="rounded-2xl border border-line-strong bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-mute">{label}</span>
        <span className="num text-xs text-dim">{owner ? shortKey(owner) : "—"}</span>
      </div>
      {!owner ? (
        <p className="mt-3 text-sm text-dim">No wallet yet.</p>
      ) : positions === undefined ? (
        <p className="mt-3 text-sm text-dim">Positions temporarily unavailable.</p>
      ) : open.length === 0 && resolved ? (
        // Resolved positions leave Jupiter's index and their accounts close on-chain. The fill stays.
        <div className="mt-3 text-sm text-dim">
          <p>Settled. Jupiter has closed this wallet&apos;s positions on the game.</p>
          {fill?.state === "ok" && sig ? (
            <p className="mt-2 text-[11px] text-mute">
              Fill confirmed on Solana, signed by this wallet ·{" "}
              <a className="underline" href={`https://solscan.io/tx/${sig}`} target="_blank" rel="noreferrer">
                view fill
              </a>
            </p>
          ) : null}
        </div>
      ) : open.length === 0 ? (
        <p className="mt-3 text-sm text-dim">No open position on this game.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {open.map((p) => {
            const { side, what } = sideLabel(p);
            const resolved = !!p.marketMetadata?.result;
            const won = resolved && p.marketMetadata.result === (p.isYes ? "yes" : "no");
            const pnl = usd(p.pnlUsd);
            return (
              <li key={p.pubkey} className="py-3">
                <div className="display text-2xl font-bold leading-none">
                  {side === "YES" ? "Back" : "Fade"} {what}
                </div>
                <dl className="num mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div>
                    <dt className="text-[9px] uppercase tracking-wider text-mute">Stake</dt>
                    <dd className="text-fg">{fmtUsd(usd(p.totalCostUsd))}</dd>
                  </div>
                  <div>
                    <dt className="text-[9px] uppercase tracking-wider text-mute">Entry</dt>
                    <dd className="text-fg">{cents(p.avgPriceUsd)}</dd>
                  </div>
                  <div>
                    <dt className="text-[9px] uppercase tracking-wider text-mute">{resolved ? "Result" : "Value now"}</dt>
                    <dd className="text-fg">{resolved ? (won ? "Won" : "Lost") : p.valueUsd != null ? fmtUsd(usd(p.valueUsd)) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[9px] uppercase tracking-wider text-mute">{resolved ? "Pays" : "P&L"}</dt>
                    <dd className={resolved ? "text-fg" : pnl > 0 ? "text-win" : pnl < 0 ? "text-loss" : "text-fg"}>
                      {resolved ? fmtUsd(usd(p.payoutUsd)) : fmtUsd(pnl, { sign: true })}
                    </dd>
                  </div>
                </dl>
                <div className="mt-2 text-[11px] text-mute">
                  Pays {fmtUsd(usd(p.payoutUsd))} if right ·{" "}
                  <a className="underline" href={`https://solscan.io/account/${p.pubkey}`} target="_blank" rel="noreferrer">
                    position on Solscan
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** How the two sets of positions relate, only when the market semantics make it certain. */
function relation(a: Position[] | undefined, b: Position[] | undefined): string | null {
  if (!a?.length || !b?.length) return null;
  const pairs = a.flatMap((x) => b.map((y) => [x, y] as const));
  const sameMarket = pairs.filter(([x, y]) => x.marketId === y.marketId);
  if (sameMarket.some(([x, y]) => x.isYes !== y.isYes)) return "Opposite sides of the same market.";
  if (sameMarket.length && sameMarket.every(([x, y]) => x.isYes === y.isYes)) return "Same side.";
  const moneylines = pairs.filter(([x, y]) => x.marketMetadata?.sportsMarketType === "moneyline" && y.marketMetadata?.sportsMarketType === "moneyline" && x.isYes && y.isYes);
  if (moneylines.some(([x, y]) => x.marketId !== y.marketId)) return "Opposite teams to win.";
  return null;
}

export default async function VsPage({ params, searchParams }: Props) {
  const { eventId } = await params;
  const q = await searchParams;
  const a = first(q.a);
  const b = first(q.b);
  const ta = first(q.ta);
  const tb = first(q.tb);
  if ((a && !isPubkey(a)) || (b && !isPubkey(b))) notFound();
  const [e, score, pa, pb, fa, fb] = await Promise.all([loadEvent(eventId), loadScore(eventId), onEvent(a, eventId), onEvent(b, eventId), fillFor(a, ta), fillFor(b, tb)]);
  if (!e) notFound();
  const resolved = (e.markets ?? []).some((m) => !!m.result);
  const league = leagueMeta(e.subcategory);
  const title = cleanTitle(e.subcategory, e.metadata.title);
  const live = !!score?.live;
  const rel = relation(pa, pb);
  // Two wallets named but one has nothing indexed yet: usually a fill from seconds ago.
  const waiting = !resolved && !!a && !!b && (!pa?.length || !pb?.length);
  const href = `/vs/${eventId}?${new URLSearchParams({ ...(a ? { a } : {}), ...(b ? { b } : {}), ...(ta ? { ta } : {}), ...(tb ? { tb } : {}) })}`;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 pb-12 pt-5">
      {/* A wallet that just filled shows up in Jupiter's index a few seconds later: poll fast until both are here. */}
      <Refresh everyMs={waiting ? 5_000 : live ? 15_000 : 60_000} />
      <header className="flex items-center justify-between">
        <Link href="/" className="leading-none">
          <Lockup size={22} />
        </Link>
        <span className="text-[11px] uppercase tracking-widest text-mute">Head to head</span>
      </header>

      <section className="mt-6 text-center">
        <div className="text-[11px] uppercase tracking-widest text-mute">{league.name}</div>
        <h1 className="display mt-1 text-balance text-4xl font-bold leading-[0.95]">{title}</h1>
        <div className="num mt-3">
          {score?.score ? (
            <>
              <div className="display text-5xl font-bold leading-none">{score.score}</div>
              <div className="mt-1 text-xs text-dim">
                {live ? <span className="text-live">Live</span> : score.ended ? "Final" : score.status ?? ""}
                {live && score.period ? ` · ${score.period} ${score.elapsed ?? ""}` : ""}
              </div>
            </>
          ) : (
            <div className="text-sm text-dim">{e.isLive ? "Score unavailable right now." : "Not started."}</div>
          )}
        </div>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Column label="Wallet A" owner={a} positions={pa} resolved={resolved} fill={fa} sig={ta} />
        <Column label="Wallet B" owner={b} positions={pb} resolved={resolved} fill={fb} sig={tb} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="display text-2xl font-bold leading-none">{rel ?? (pa?.length && pb?.length ? "Two positions. One game." : waiting ? "Waiting for the second position…" : resolved && !pa?.length && !pb?.length ? "Settled." : "One position so far.")}</p>
        <ShareButton legs={[]} href={href} text={`${title} on Evens. Two wallets, one game:`} />
      </div>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-mute">
        Each wallet holds its own position on Jupiter&apos;s market, filled from its own wallet. Values and P&amp;L are Jupiter&apos;s marks and move until the market settles. Nothing here is matched between the two wallets.
      </p>
    </main>
  );
}
