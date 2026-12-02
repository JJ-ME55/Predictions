"use client";

import type { ReactNode } from "react";
import { leagueMeta, mult } from "@/lib/chaos";

/** Team colour as a translucent tint, for a held side. Anything that is not a 6-digit hex gets no tint. */
export function tint(color: string | null | undefined): string | undefined {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? `${color}22` : undefined;
}

/** The only place a team colour appears: a 10px chip beside the name. Never a fill. */
export function TeamChip({ color, className = "" }: { color: string | null | undefined; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] border border-line ${className}`}
      style={{ background: color ?? "var(--line-strong)" }}
    />
  );
}

/**
 * The ticket skin every game row on the home page shares with the Chaos card:
 * a slate card with a hairline, team colour only in the chips.
 */
export function Ticket({
  live,
  children,
  className = "",
}: {
  left?: string | null;
  right?: string | null;
  live?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={`rounded-xl border bg-card px-4 py-3 text-fg ${live ? "border-line-strong" : "border-line"} ${className}`}>
      {children}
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
        <div className="flex items-center gap-1.5 text-xs text-dim">
          {l.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={l.logo} alt="" className="h-5 w-5 rounded-full bg-white object-contain p-px" />
          ) : null}
          <span>{l.name}</span>
          {live ? (
            <span className="num ml-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-live">
              <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> Live
            </span>
          ) : when ? (
            <span className="num ml-1 text-[11px]">{when}</span>
          ) : null}
        </div>
        <h3 className="mt-1 truncate text-base font-bold leading-tight">{title}</h3>
      </div>
      {right ?? (score ? <div className="num shrink-0 text-2xl font-semibold leading-none">{score}</div> : null)}
    </header>
  );
}

/** Price button for one side of a game. Team colour is a chip, and a hairline once held. */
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
      className={`num flex h-12 min-w-0 flex-1 flex-col items-start justify-center rounded-lg border bg-bg px-2.5 leading-tight text-fg transition-colors ${
        held ? "" : "border-line hover:border-line-strong"
      }`}
      style={held ? { borderColor: color ?? "var(--line-strong)", background: tint(color) ?? "var(--bg)" } : undefined}
    >
      <span className="flex w-full min-w-0 items-center gap-1.5 text-left text-sm font-semibold">
        <TeamChip color={color} />
        <span className="truncate">{label}</span>
      </span>
      <span className="text-[11px] text-dim">
        {cents}¢ <span className="text-mute">{mult(cents / 100)}</span>
      </span>
    </button>
  );
}
