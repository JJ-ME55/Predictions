"use client";

import type { ReactNode } from "react";
import { leagueMeta, mult } from "@/lib/chaos";

/**
 * The ticket skin every game row on the home page shares with the Chaos card:
 * a white stub with the two team colours as its edges, dark text inside.
 */
export function Ticket({
  left,
  right,
  live,
  children,
  className = "",
}: {
  left: string | null;
  right: string | null;
  live?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const bg = `linear-gradient(135deg, ${left ?? "#2b7fff"} 0%, ${right ?? "#ff4d8d"} 100%)`;
  return (
    <article className={`rounded-2xl p-[3px] ${live ? "shadow-[0_0_0_2px_rgba(198,255,62,0.5)]" : ""} ${className}`} style={{ background: bg }}>
      <div className="rounded-[13px] bg-white px-4 py-3 text-[#111]">{children}</div>
    </article>
  );
}

export function TicketHeader({
  league,
  title,
  live,
  score,
  when,
  right,
}: {
  league: string;
  title: string;
  live: boolean;
  score?: string | null;
  when?: string | null;
  right?: ReactNode;
}) {
  const l = leagueMeta(league);
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#8a8f98]">
          {l.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={l.logo} alt="" className="h-5 w-5 object-contain" />
          ) : null}
          <span className="text-[#111]">{l.name}</span>
          {live ? (
            <span className="ml-1 inline-flex items-center gap-1 text-[#16a34a]">
              <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-[#16a34a]" /> Live
            </span>
          ) : when ? (
            <span className="ml-1 normal-case tracking-normal text-[#b45309]">{when}</span>
          ) : null}
        </div>
        <h3 className="display mt-1 truncate text-lg font-bold leading-tight">{title}</h3>
      </div>
      {right ?? (score ? <div className="num display shrink-0 text-2xl font-bold leading-none">{score}</div> : null)}
    </header>
  );
}

/** Price button for one side of a game. */
export function SideButton({
  label,
  cents,
  color,
  onClick,
  title,
  held,
}: {
  label: string;
  cents: number;
  color: string | null;
  onClick: () => void;
  title?: string;
  held?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`num flex h-12 min-w-0 flex-1 flex-col items-start justify-center rounded-lg border px-2.5 leading-tight transition-colors ${
        held ? "border-transparent text-white" : "border-[#e5e7eb] bg-[#f8f9fb] text-[#111] hover:border-[#c9ced6]"
      }`}
      style={held ? { background: color ?? "#111" } : undefined}
    >
      <span className="w-full truncate text-left text-sm font-semibold" style={!held ? { color: color ?? undefined } : undefined}>
        {label}
      </span>
      <span className={`text-[11px] ${held ? "text-white/85" : "text-[#55606e]"}`}>
        {cents}¢ <span className={held ? "text-white/60" : "text-[#8a8f98]"}>{mult(cents / 100)}</span>
      </span>
    </button>
  );
}
