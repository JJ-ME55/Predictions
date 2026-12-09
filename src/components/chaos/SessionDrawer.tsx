"use client";

import Link from "next/link";
import { sessionTotals, type Pick } from "@/lib/chaos";
import { clearSession, type ChaosSession } from "@/lib/chaosStore";
import { fmtUsd } from "@/lib/money";
import { ShareButton } from "@/components/ShareButton";
import { fmtMult } from "@/lib/share";

function status(p: Pick): { text: string; tone: string } {
  if (p.mode === "demo") return { text: "demo", tone: "text-mute" };
  switch (p.status) {
    case "building":
      return { text: "quoting…", tone: "text-dim" };
    case "signing":
      return { text: "sign in wallet", tone: "text-dim" };
    case "submitting":
      return { text: "sending…", tone: "text-dim" };
    case "confirming":
      return { text: "filling…", tone: "text-dim" };
    case "filled":
      return { text: "filled", tone: "text-win" };
    case "failed":
      return { text: p.error ?? "failed", tone: "text-loss" };
    default:
      return { text: "", tone: "" };
  }
}

export function SessionDrawer({
  session,
  prices,
  me,
  onClose,
}: {
  session: ChaosSession;
  prices: Map<string, number>;
  me: string | null;
  onClose: () => void;
}) {
  const t = sessionTotals(session.picks, prices);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-3" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl border border-line-strong bg-card sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="border-b border-line px-5 py-4">
          <div className="flex items-baseline justify-between">
            <h3 className="display text-3xl font-bold leading-none">This session</h3>
            <span className="num text-xs text-mute">{t.picks} picks</span>
          </div>
          <div className="num mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-raised px-2 py-2">
              <div className="text-[10px] uppercase tracking-wider text-mute">In</div>
              <div className="text-base text-fg">{fmtUsd(t.spent)}</div>
            </div>
            <div className="rounded-lg bg-raised px-2 py-2">
              <div className="text-[10px] uppercase tracking-wider text-mute">Now</div>
              <div className={`text-base ${t.pnl > 0 ? "text-win" : t.pnl < 0 ? "text-loss" : "text-fg"}`}>{fmtUsd(t.pnl, { sign: true })}</div>
            </div>
            <div className="rounded-lg bg-raised px-2 py-2">
              <div className="text-[10px] uppercase tracking-wider text-mute">If all win</div>
              <div className="text-base text-fg">{fmtUsd(t.ifAllWin)}</div>
            </div>
          </div>
        </header>

        <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
          {session.combos.map((c) => (
            <li key={c.id} className="py-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 flex-wrap items-center gap-1">
                  <span className="num mr-1 text-[10px] font-semibold uppercase tracking-wider text-dim">Combo</span>
                  {c.legs.map((l) => (
                    <span key={l.marketId} className="num rounded border bg-bg px-1.5 py-0.5 text-[11px] font-bold text-fg" style={{ borderColor: l.color ?? "var(--line-strong)" }}>
                      {l.abbr ?? l.side}
                    </span>
                  ))}
                </span>
                <span className="num shrink-0 text-right">
                  <div className="text-fg">{fmtUsd(c.payout)}</div>
                  <div className="text-[11px] text-mute">{c.mode === "demo" ? "demo" : c.status === "failed" ? c.error ?? "failed" : "placed"}</div>
                </span>
              </div>
              <div className="num mt-0.5 flex items-center justify-between gap-2 text-[11px] text-mute">
                <span>
                {fmtUsd(c.stake)} · all {c.legs.length} must win
                {c.signature ? (
                  <>
                    {" · "}
                    <a className="underline" href={`https://solscan.io/tx/${c.signature}`} target="_blank" rel="noreferrer">
                      tx
                    </a>
                  </>
                ) : null}
                </span>
                {c.status !== "failed" ? (
                  <ShareButton
                    legs={c.legs.map((l) => ({ eventId: l.eventId, marketId: l.marketId, isYes: true }))}
                    owner={c.mode === "live" ? c.owner : null}
                    tx={c.mode === "live" ? c.signature : null}
                    order={c.mode === "live" ? c.orderId : null}
                    text={`My ${c.legs.length}-leg combo on Evens pays ${fmtMult(c.payout / c.stake)}. Take it or fade it:`}
                    className="h-7 px-2 text-[11px]"
                  />
                ) : null}
              </div>
            </li>
          ))}
          {session.picks.length === 0 && session.combos.length === 0 ? <li className="py-8 text-center text-sm text-mute">No picks yet. Swipe a card.</li> : null}
          {session.picks.map((p) => {
            const s = status(p);
            const px = prices.get(p.marketId) ?? p.price;
            const pnl = p.status === "failed" ? 0 : p.contracts * px - p.stake;
            return (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="truncate">
                    <span className="font-semibold text-fg">{p.side}</span> <span className="text-mute">· {p.title}</span>
                  </div>
                  <div className="num text-[11px] text-mute">
                    {fmtUsd(p.stake)} at {Math.round(p.price * 100)}¢ → now {Math.round(px * 100)}¢ · pays {fmtUsd(p.payout)}
                    {p.signature ? (
                      <>
                        {" · "}
                        <a className="underline" href={`https://solscan.io/tx/${p.signature}`} target="_blank" rel="noreferrer">
                          tx
                        </a>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {p.status !== "failed" ? (
                    <ShareButton
                      legs={[{ eventId: p.eventId, marketId: p.marketId, isYes: true }]}
                      text={`I'm backing ${p.side} at ${Math.round(p.price * 100)}¢ on Evens. Back me or fade me:`}
                      label=""
                      className="h-7 w-7 justify-center px-0"
                    />
                  ) : null}
                  <div className="num text-right">
                    <div className={pnl > 0 ? "text-win" : pnl < 0 ? "text-loss" : "text-dim"}>{p.status === "failed" ? "—" : fmtUsd(pnl, { sign: true })}</div>
                    <div className={`text-[11px] ${s.tone}`}>{s.text}</div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <footer className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
          <button
            onClick={() => {
              if (window.confirm("Clear this session's pick list? Real positions stay in your wallet.")) clearSession();
            }}
            className="text-xs text-mute underline-offset-2 hover:text-fg hover:underline"
          >
            Clear list
          </button>
          <Link href={me ? `/?w=${me}` : "/"} className="h-9 rounded-lg border border-line-strong px-3 text-xs leading-9 text-fg">
            Open the board →
          </Link>
        </footer>
      </div>
    </div>
  );
}
