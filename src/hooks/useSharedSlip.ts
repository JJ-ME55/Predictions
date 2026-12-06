"use client";

import { useEffect } from "react";
import type { SharedLeg } from "@/lib/share";
import { PENDING_KEY } from "@/components/TakeLink";

/** A pick stashed by the share page's Back/Fade button, if it is fresh. */
function pending(): { code: string; vs: string | null } | null {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_KEY);
    const j = JSON.parse(raw) as { code?: string; vs?: string | null; at?: number };
    if (!j.code || !j.at || Date.now() - j.at > 120_000) return null;
    return { code: j.code, vs: j.vs ?? null };
  } catch {
    return null;
  }
}

/**
 * A page opened with ?slip=<code> (from a share link) resolves the slip once and hands
 * the legs to the caller, then drops the param so a reload does not do it twice.
 */
export function useSharedSlip(onLegs: (legs: SharedLeg[], vs: string | null) => void) {
  useEffect(() => {
    const u = new URL(window.location.href);
    let code = u.searchParams.get("slip");
    let vs = u.searchParams.get("vs");
    if (code) {
      u.searchParams.delete("slip");
      u.searchParams.delete("vs");
      window.history.replaceState(null, "", u);
      try {
        window.localStorage.removeItem(PENDING_KEY);
      } catch {}
    } else {
      // The query string did not survive the navigation (some in-app browsers): use the stash.
      const p = pending();
      if (!p) return;
      code = p.code;
      vs = p.vs;
    }
    // No cleanup cancel: React's dev double-run would cancel the only fetch, since the
    // second run finds the param already gone.
    fetch(`/api/slip/${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { legs?: SharedLeg[] } | null) => {
        if (j?.legs?.length) onLegs(j.legs, vs);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
