/**
 * The Evens mark: two slanted bars with a swept tail, an italic equals sign.
 * Evens is the fair price, 1/1, and the two bars are the two sides of a game.
 * One colour, from currentColor. Drawn on a 25 x 24 grid; holds at 16px.
 * Source: evens-mark.afdesign on the Desktop.
 */
export const MARK_PATHS = [
  "M3 10L6 4h15.5c1.5 0 2.5-.4 3.1-1-1.4 3.2-4.2 6.2-8.1 7z",
  "M1 20l3-6h15.5c1.5 0 2.5-.4 3.1-1-1.4 3.2-4.2 6.2-8.1 7z",
] as const;

export function Mark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 25 24" fill="currentColor" className={className} aria-hidden>
      {MARK_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Mark plus wordmark, for headers. */
export function Lockup({ size = 22, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark size={size} />
      <span className="display font-bold leading-none" style={{ fontSize: size * 1.2 }}>
        Evens
      </span>
    </span>
  );
}
