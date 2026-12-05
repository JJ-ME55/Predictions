"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import type React from "react";
import type { Card } from "@/lib/chaos";
import { cleanTitle, crestUrl, leagueMeta, mult, sideLabel, STAKES, whenLabel, type Stake } from "@/lib/chaos";
import { LeagueBadge } from "@/components/LeagueBadge";
import type { GameScore } from "@/lib/types";
import { fmtUsd } from "@/lib/money";
import { TeamChip, tint } from "@/components/Ticket";
import { Lockup } from "@/components/Mark";

export type Dir = "left" | "right" | "up";

const COMMIT_PX = 110;
const COMMIT_UP_PX = 90;

function Pill({ children, on, color }: { children: React.ReactNode; on?: boolean; color?: string | null }) {
  return (
    <span
      className="display inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-0.5 align-middle text-[1.35em] font-bold leading-tight transition-colors"
      style={{
        borderColor: on ? (color ?? "var(--fg)") : "var(--line)",
        background: on ? (tint(color) ?? "var(--bg-raised)") : "var(--bg)",
        color: "var(--fg)",
      }}
    >
      {children}
    </span>
  );
}

/** Big faint crest behind one half of the sentence. Falls back to the market image if the primary 404s. */
function Crest({ src, fallback, side, opacity }: { src: string | null; fallback: string | null; side: "left" | "right"; opacity: number }) {
  const [url, setUrl] = useState(src);
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      onError={() => setUrl(url === fallback ? null : fallback)}
      className={`pointer-events-none absolute top-1/2 h-[62%] w-[62%] -translate-y-1/2 object-contain transition-opacity ${side === "left" ? "object-left" : "object-right"}`}
      style={{ [side]: "-22%", opacity }}
    />
  );
}

export function SwipeCard({
  card,
  score,
  stake,
  onSwipe,
  onDraw,
  onStake,
  onSettings,
  interactive,
  armedLive,
  nudge,
}: {
  card: Card;
  score: GameScore | null;
  stake: number;
  onSwipe: (dir: Dir) => void;
  onDraw: () => void;
  onStake: (s: Stake) => void;
  onSettings: () => void;
  interactive: boolean;
  /** True when a swipe will spend real USDC. Changes the overlay wording. */
  armedLive: boolean;
  /** External swipe request (keyboard / buttons): animate out in this direction. */
  nudge: Dir | null;
}) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [dragLeaving, setDragLeaving] = useState<Dir | null>(null);
  // A nudge from the buttons or keyboard animates out exactly like a drag commit.
  const leaving = nudge ?? dragLeaving;
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const el = useRef<HTMLDivElement>(null);

  const commit = useCallback(
    (dir: Dir) => {
      if (leaving) return;
      setDragLeaving(dir);
    },
    [leaving],
  );

  // Once the card is leaving, hand the swipe to the feed after the exit animation.
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => onSwipe(leaving), 260);
    return () => window.clearTimeout(t);
  }, [leaving, onSwipe]);

  const onDown = (e: RPE<HTMLDivElement>) => {
    if (!interactive || leaving) return;
    if ((e.target as HTMLElement).closest("button")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    el.current?.setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: RPE<HTMLDivElement>) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onUp = (e: RPE<HTMLDivElement>) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    start.current = null;
    if (dy < -COMMIT_UP_PX && Math.abs(dy) > Math.abs(dx)) commit("up");
    else if (dx > COMMIT_PX) commit("right");
    else if (dx < -COMMIT_PX) commit("left");
    else setDrag({ x: 0, y: 0, active: false });
  };

  const x = leaving === "left" ? -900 : leaving === "right" ? 900 : drag.x;
  const y = leaving === "up" ? -1100 : leaving ? drag.y - 80 : drag.y;
  const rot = leaving === "left" ? -25 : leaving === "right" ? 25 : drag.x / 14;
  const lean: Dir | null =
    Math.abs(drag.x) > 30 && Math.abs(drag.x) >= Math.abs(drag.y) ? (drag.x > 0 ? "right" : "left") : drag.y < -40 ? "up" : null;
  const strength = Math.min(1, Math.max(Math.abs(drag.x) / COMMIT_PX, -drag.y / COMMIT_UP_PX));
  const shown = leaving ?? lean;

  const focus = shown === "left" ? card.left : shown === "right" ? card.right : null;
  const when = card.isLive
    ? score?.period
      ? `live · ${score.period}${score.elapsed ? ` ${score.elapsed}` : ""}`
      : "live now"
    : whenLabel(card.beginAt);
  const league = leagueMeta(card.league);


  return (
    <div
      ref={el}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="chaos-card absolute inset-0 flex select-none touch-none flex-col overflow-hidden rounded-2xl border border-line bg-card p-3 shadow-2xl sm:p-4"
      style={{
        transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`,
        transition: drag.active && !leaving ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1), opacity 260ms",
        opacity: leaving ? 0 : 1,
        cursor: interactive ? "grab" : "default",
      }}
    >
      {/* Skip overlay */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 display text-center text-6xl font-bold text-fg"
        style={{ opacity: shown === "up" ? Math.max(0.4, strength) : 0 }}
      >
        Skip
      </div>

      {/* Pick stamp */}
      {focus ? (
        <div
          className="display pointer-events-none absolute left-1/2 top-[18%] z-10 -translate-x-1/2 rounded-lg border-4 bg-card/80 px-4 pb-1 pt-2 text-6xl font-bold leading-none"
          style={{
            borderColor: focus.color ?? "var(--fg)",
            color: focus.color ?? "var(--fg)",
            opacity: Math.max(0.5, strength),
            transform: `translateX(-50%) rotate(${shown === "left" ? -10 : 10}deg) scale(${0.85 + 0.15 * strength})`,
          }}
        >
          {sideLabel(card.league, focus.name, focus.abbr)}
        </div>
      ) : null}

      {/* The ticket */}
      <div className="ticket relative flex min-h-0 flex-1 flex-col text-fg">
        {/* Top stub */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden px-3 pt-2">
          {/* Each half of the card wears its team's colour; the picked side turns it up */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-3/5 transition-opacity"
            style={{
              background: `linear-gradient(100deg, ${card.left.color ?? "var(--line-strong)"} 0%, transparent 70%)`,
              opacity: shown === "left" ? 0.6 : shown === "right" ? 0.08 : 0.28,
            }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-3/5 transition-opacity"
            style={{
              background: `linear-gradient(-100deg, ${card.right.color ?? "var(--line-strong)"} 0%, transparent 70%)`,
              opacity: shown === "right" ? 0.6 : shown === "left" ? 0.08 : 0.28,
            }}
          />
          <Crest
            src={crestUrl(card.league, card.left.abbr, card.left.imageUrl)}
            fallback={card.left.imageUrl}
            side="left"
            opacity={shown === "left" ? 0.95 : shown === "right" ? 0.12 : 0.55}
          />
          <Crest
            src={crestUrl(card.league, card.right.abbr, card.right.imageUrl)}
            fallback={card.right.imageUrl}
            side="right"
            opacity={shown === "right" ? 0.95 : shown === "left" ? 0.12 : 0.55}
          />
          <div className="relative flex items-center justify-between text-xs text-dim">
            <span className="flex items-center gap-2">
              {league.logo || league.short !== league.name ? <LeagueBadge league={card.league} size={28} /> : null}
              <span>{league.name}</span>
            </span>
            {card.isLive ? (
              <span className="num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-live">
                <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> Live
              </span>
            ) : null}
          </div>
          <h3 className="display relative mt-3 text-center text-4xl font-bold leading-[0.95]">{cleanTitle(card.league, card.title)}</h3>
          {score?.score ? <div className="display relative mt-2 text-center text-7xl font-bold leading-none">{score.score}</div> : null}

          <div className="relative flex flex-1 flex-col items-center justify-center gap-2 py-3 text-center text-lg leading-[2.1] text-fg sm:text-xl">
            <div>
              {focus ? (
                <>
                  <Pill on color={focus.color}>
                    {sideLabel(card.league, focus.name, focus.abbr)}
                  </Pill>{" "}
                  to win
                </>
              ) : (
                <>
                  <Pill color={card.left.color}>← {sideLabel(card.league, card.left.name, card.left.abbr)}</Pill> or{" "}
                  <Pill color={card.right.color}>{sideLabel(card.league, card.right.name, card.right.abbr)} →</Pill> to win
                </>
              )}
            </div>
            <div>
              <Pill>{when}</Pill>
            </div>
          </div>
        </div>

        {/* Perforation */}
        <div className="relative flex h-6 items-center">
          <span className="absolute -left-6 top-0 h-6 w-6 rounded-full border border-line bg-bg" />
          <span className="absolute -right-6 top-0 h-6 w-6 rounded-full border border-line bg-bg" />
          <span className="mx-4 flex-1 border-t border-dashed border-line-strong" />
        </div>

        {/* Numbers */}
        <div className="px-3 pb-2 pt-1">
          <table className="num w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-dim">
                <th className="w-1/4 pb-1 text-left font-medium"></th>
                <th className="pb-1 text-right font-semibold" style={{ color: shown === "left" ? "var(--fg)" : "var(--fg-dim)" }}>
                  <span className="inline-flex items-center gap-1.5"><TeamChip color={card.left.color} />{sideLabel(card.league, card.left.name, card.left.abbr)}</span>
                </th>
                <th className="pb-1 text-right font-semibold" style={{ color: shown === "right" ? "var(--fg)" : "var(--fg-dim)" }}>
                  <span className="inline-flex items-center gap-1.5"><TeamChip color={card.right.color} />{sideLabel(card.league, card.right.name, card.right.abbr)}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-0.5 text-dim">Price</td>
                <td className="py-0.5 text-right font-semibold">
                  {Math.round(card.left.price * 100)}¢ <span className="text-dim">{mult(card.left.price)}</span>
                </td>
                <td className="py-0.5 text-right font-semibold">
                  {Math.round(card.right.price * 100)}¢ <span className="text-dim">{mult(card.right.price)}</span>
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-dim">Pays</td>
                <td className="py-0.5 text-right text-base font-bold text-fg">{fmtUsd(card.left.payoutFor(stake))}</td>
                <td className="py-0.5 text-right text-base font-bold text-fg">{fmtUsd(card.right.payoutFor(stake))}</td>
              </tr>
            </tbody>
          </table>
          <div className="mt-3 flex items-center gap-1.5">
            <span className="num mr-1 text-[11px] uppercase tracking-wider text-dim">Stake</span>
            {STAKES.map((v) => (
              <button
                key={v}
                onClick={() => onStake(v)}
                disabled={!interactive}
                className={`num h-8 flex-1 rounded-full border text-xs font-semibold transition-colors ${
                  stake === v ? "border-fg bg-fg text-bg" : "border-line bg-bg text-fg hover:border-line-strong"
                }`}
              >
                {fmtUsd(v).replace(".00", "")}
              </button>
            ))}
            {card.draw ? (
              <button
                onClick={onDraw}
                disabled={!interactive}
                className="num h-8 flex-1 rounded-full border border-line text-xs text-dim hover:bg-raised disabled:opacity-40"
                title={`Draw pays ${fmtUsd(card.draw.payoutFor(stake))}`}
              >
                Draw {Math.round(card.draw.price * 100)}¢
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between px-2 text-[11px] text-dim">
        <Lockup size={14} className="text-dim" />
        <button onClick={onSettings} className="num rounded-full border border-line px-2.5 py-0.5 text-dim hover:text-fg">
          {armedLive ? "real money" : "demo"} · settings
        </button>
      </div>
    </div>
  );
}
