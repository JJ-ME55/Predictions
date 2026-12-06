"use client";

import type { CSSProperties, ReactNode } from "react";

export const PENDING_KEY = "evens.pendingSlip";

/**
 * Back/Fade on the share page. A full page load carries ?slip and ?vs in the URL; some in-app
 * browsers drop the query string on the way, so the pick is also stashed in localStorage for the
 * board to pick up (see useSharedSlip).
 */
export function TakeLink({ href, code, vs, className, style, children }: { href: string; code: string; vs: string | null; className?: string; style?: CSSProperties; children: ReactNode }) {
  const stash = () => {
    try {
      window.localStorage.setItem(PENDING_KEY, JSON.stringify({ code, vs, at: Date.now() }));
    } catch {
      // Private mode or storage full: the URL still carries it.
    }
  };
  return (
    <a href={href} onClick={stash} onTouchStart={stash} className={className} style={style}>
      {children}
    </a>
  );
}
