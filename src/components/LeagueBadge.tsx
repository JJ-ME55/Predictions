import { leagueMeta } from "@/lib/leagues";

/** A league's logo where we have one, else its short code in a chip. Same footprint either way. */
export function LeagueBadge({ league, size = 20, className = "" }: { league: string; size?: number; className?: string }) {
  const l = leagueMeta(league);
  const box = { width: size, height: size };
  if (l.logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={l.logo} alt="" style={box} className={`shrink-0 rounded-full bg-white object-contain p-px ${className}`} />;
  }
  return (
    <span
      style={{ ...box, fontSize: Math.max(8, Math.round(size * 0.36)) }}
      className={`num inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-raised font-bold leading-none tracking-tight text-fg ${className}`}
    >
      {l.short}
    </span>
  );
}
