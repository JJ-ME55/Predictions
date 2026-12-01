"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import type React from "react";
import type { Card } from "@/lib/chaos";
import { crestUrl, leagueMeta, mult, STAKES, whenLabel, type Stake } from "@/lib/chaos";
import type { GameScore } from "@/lib/types";
import { fmtUsd } from "@/lib/money";

export type Dir = "left" | "right" | "up";

const COMMIT_PX = 110;
const COMMIT_UP_PX = 90;

function Pill({ children, on, color }: { children: React.ReactNode; on?: boolean; color?: string | null }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 align-middle font-semibold transition-colors"
      style={{
        borderColor: on ? (color ?? "#111") : "#e5e7eb",
        background: on ? (color ?? "#111") : "#fff",
        color: on ? "#fff" : "#111",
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
      className={`pointer-events-none absolute top-1/2 h-[62%] w-[62%] -translate-y-1/2 object-contain mix-blend-multiply transition-opacity ${side === "left" ? "object-left" : "object-right"}`}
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
  const bg = `linear-gradient(135deg, ${card.left.color ?? "#2b7fff"} 0%, ${card.right.color ?? "#ff4d8d"} 100%)`;


  return (
    <div
      ref={el}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="chaos-card absolute inset-0 flex select-none touch-none flex-col overflow-hidden rounded-[28px] p-3 shadow-2xl sm:p-4"
      style={{
        background: bg,
        transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`,
        transition: drag.active && !leaving ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1), opacity 260ms",
        opacity: leaving ? 0 : 1,
        cursor: interactive ? "grab" : "default",
      }}
    >
      {/* Skip overlay */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 text-center text-5xl font-black uppercase tracking-widest text-white drop-shadow"
        style={{ opacity: shown === "up" ? Math.max(0.4, strength) : 0 }}
      >
        Skip
      </div>

      {/* The ticket */}
      <div className="ticket relative flex min-h-0 flex-1 flex-col text-[#111]">
        {/* Top stub */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl bg-white px-5 pt-4">
          {/* Faint team crests behind the sentence */}
          <Crest
            src={crestUrl(card.league, card.left.abbr, card.left.imageUrl)}
            fallback={card.left.imageUrl}
            side="left"
            opacity={shown === "left" ? 0.75 : shown === "right" ? 0.18 : 0.4}
          />
          <Crest
            src={crestUrl(card.league, card.right.abbr, card.right.imageUrl)}
            fallback={card.right.imageUrl}
            side="right"
            opacity={shown === "right" ? 0.75 : shown === "left" ? 0.18 : 0.4}
          />
          <div className="relative flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-[#8a8f98]">
            <span className="flex items-center gap-2">
              {league.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={league.logo} alt="" className="h-8 w-8 object-contain" />
              ) : null}
              <span className="text-[#111]">{league.name}</span>
            </span>
            {card.isLive ? (
              <span className="inline-flex items-center gap-1.5 text-[#16a34a]">
                <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-[#16a34a]" /> Live
              </span>
            ) : null}
          </div>
          <h3 className="display relative mt-2 text-center text-2xl font-bold leading-tight">{card.title}</h3>
          {score?.score ? <div className="num mt-1 text-center text-lg font-semibold text-[#111]">{score.score}</div> : null}

          <div className="relative flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center text-xl leading-[2.2] text-[#3a4452] [text-shadow:0_0_14px_#fff,0_0_6px_#fff] sm:text-2xl">
            <div>
              {focus ? (
                <>
                  <Pill on color={focus.color}>
                    {focus.abbr ?? focus.name}
                  </Pill>{" "}
                  to win
                </>
              ) : (
                <>
                  <Pill color={card.left.color}>← {card.left.abbr ?? card.left.name}</Pill> or{" "}
                  <Pill color={card.right.color}>{card.right.abbr ?? card.right.name} →</Pill> to win
                </>
              )}
            </div>
            <div>
              <Pill>{when}</Pill>
            </div>
          </div>
        </div>

        {/* Perforation */}
        <div className="relative flex h-6 items-center bg-white">
          <span className="absolute -left-3 top-0 h-6 w-6 rounded-full" style={{ background: bg }} />
          <span className="absolute -right-3 top-0 h-6 w-6 rounded-full" style={{ background: bg }} />
          <span className="mx-8 flex-1 border-t-2 border-dashed border-[#e5e7eb]" />
        </div>

        {/* Numbers */}
        <div className="rounded-b-2xl bg-white px-5 pb-4 pt-1">
          <table className="num w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#8a8f98]">
                <th className="w-1/4 pb-1 text-left font-medium"></th>
                <th className="pb-1 text-right font-semibold" style={{ color: shown === "left" ? (card.left.color ?? "#111") : "#8a8f98" }}>
                  {card.left.abbr ?? card.left.name}
                </th>
                <th className="pb-1 text-right font-semibold" style={{ color: shown === "right" ? (card.right.color ?? "#111") : "#8a8f98" }}>
                  {card.right.abbr ?? card.right.name}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-0.5 text-[#8a8f98]">Price</td>
                <td className="py-0.5 text-right font-semibold">
                  {Math.round(card.left.price * 100)}¢ <span className="text-[#8a8f98]">{mult(card.left.price)}</span>
                </td>
                <td className="py-0.5 text-right font-semibold">
                  {Math.round(card.right.price * 100)}¢ <span className="text-[#8a8f98]">{mult(card.right.price)}</span>
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-[#8a8f98]">Pays</td>
                <td className="py-0.5 text-right font-bold text-[#16a34a]">{fmtUsd(card.left.payoutFor(stake))}</td>
                <td className="py-0.5 text-right font-bold text-[#16a34a]">{fmtUsd(card.right.payoutFor(stake))}</td>
              </tr>
            </tbody>
          </table>
          <div className="mt-3 flex items-center gap-1.5">
            <span className="num mr-1 text-[11px] uppercase tracking-wider text-[#8a8f98]">Stake</span>
            {STAKES.map((v) => (
              <button
                key={v}
                onClick={() => onStake(v)}
                disabled={!interactive}
                className={`num h-8 flex-1 rounded-full border text-xs font-semibold transition-colors ${
                  stake === v ? "border-[#111] bg-[#111] text-white" : "border-[#e5e7eb] bg-[#f8f9fb] text-[#111] hover:border-[#c9ced6]"
                }`}
              >
                {fmtUsd(v).replace(".00", "")}
              </button>
            ))}
            {card.draw ? (
              <button
                onClick={onDraw}
                disabled={!interactive}
                className="num h-8 flex-1 rounded-full border border-[#e5e7eb] text-xs text-[#55606e] hover:bg-[#f3f4f6] disabled:opacity-40"
                title={`Draw pays ${fmtUsd(card.draw.payoutFor(stake))}`}
              >
                Draw {Math.round(card.draw.price * 100)}¢
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between px-2 text-[11px] font-semibold text-white/90">
        <span className="display text-sm">
          Game <span className="opacity-80">Day</span>
        </span>
        <button onClick={onSettings} className="num rounded-full border border-white/30 px-2.5 py-0.5 text-white/90 hover:bg-white/10">
          {armedLive ? "real money" : "demo"} · settings
        </button>
      </div>
    </div>
  );
}
