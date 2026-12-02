import { useId } from "react";

/**
 * The mark: a rounded square split on the diagonal, one half filled.
 * The filled half is the side you backed. One colour, from currentColor.
 */
export function Mark({ size = 24, className = "", strokeWidth = 2 }: { size?: number; className?: string; strokeWidth?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" className={className} aria-hidden>
      <defs>
        <clipPath id={id}>
          <rect x="2" y="2" width="20" height="20" rx="5" />
        </clipPath>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5" strokeWidth={strokeWidth} />
      <polygon points="2,6 2,22 18,22" fill="currentColor" stroke="none" clipPath={`url(#${id})`} />
    </svg>
  );
}

/** Mark plus wordmark, for headers. */
export function Lockup({ size = 22, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark size={size} />
      <span className="display font-bold leading-none" style={{ fontSize: size * 1.15 }}>
        Game Day
      </span>
    </span>
  );
}
