/**
 * The Evens mark: two slanted bars, an italic equals sign.
 * Evens is the fair price, 1/1, and the two bars are the two sides of a game.
 * One colour, from currentColor. Drawn on a 24 grid; holds at 16px.
 */
export function Mark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M6 4h17l-3 6H3z" />
      <path d="M4 14h17l-3 6H1z" />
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
