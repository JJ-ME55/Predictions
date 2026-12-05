"use client";

import type { ReactNode } from "react";
import { cleanTitle, leagueMeta, mult } from "@/lib/chaos";
import { LeagueBadge } from "./LeagueBadge";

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
/** A crest that hides itself if the image 404s. */
function RowCrest({ src, side }: { src: string | null; side: "left" | "right" }) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
      className={`pointer-events-none absolute top-1/2 h-[150%] w-[38%] -translate-y-1/2 object-contain opacity-[0.22] ${side === "left" ? "object-left" : "object-right"}`}
      style={{ [side]: "-10%" }}
    />
  );
}

export function Ticket({
  left = null,
  right = null,
  crests,
  live,
  children,
  className = "",
}: {
  left?: string | null;
  right?: string | null;
  /** Crest image for each side; the row shows them faint at its edges, like the Chaos card. */
  crests?: [string | null, string | null];
  live?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={`relative overflow-hidden rounded-xl border bg-card px-4 py-3 text-fg ${live ? "border-line-strong" : "border-line"} ${className}`}>
      {crests ? (
        <>
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-30"
            style={{ background: `linear-gradient(100deg, ${left ?? "var(--line-strong)"} 0%, transparent 70%)` }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-30"
            style={{ background: `linear-gradient(-100deg, ${right ?? "var(--line-strong)"} 0%, transparent 70%)` }}
          />
          <RowCrest src={crests[0]} side="left" />
          <RowCrest src={crests[1]} side="right" />
        </>
      ) : null}
      <div className="relative">{children}</div>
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
          {l.logo || l.short !== l.name ? <LeagueBadge league={league} size={20} /> : null}
          <span>{l.name}</span>
          {live ? (
            <span className="num ml-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-live">
              <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> Live
            </span>
          ) : when ? (
            <span className="num ml-1 text-[11px]">{when}</span>
          ) : null}
        </div>
        {/* Long fixtures wrap to a second line rather than losing the away side. */}
        <h3 className="display mt-1 line-clamp-2 text-balance text-2xl font-bold leading-[0.95]">{cleanTitle(league, title)}</h3>
      </div>
      {right ?? (score ? <div className="display shrink-0 text-4xl font-bold leading-none">{score}</div> : null)}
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
      className={`num flex h-12 min-w-0 flex-1 flex-col items-start justify-center rounded-lg border border-l-4 bg-bg px-2.5 leading-tight text-fg transition-colors ${
        held ? "" : "border-line hover:border-line-strong"
      }`}
      style={held ? { borderColor: color ?? "var(--line-strong)", background: tint(color) ?? "var(--bg)" } : { borderLeftColor: color ?? "var(--line-strong)" }}
    >
      <span className="display w-full truncate text-left text-xl font-bold leading-none">{label}</span>
      <span className="text-[11px] text-dim">
        {cents}¢ <span className="text-mute">{mult(cents / 100)}</span>
      </span>
    </button>
  );
}
