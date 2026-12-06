"use client";

import { useEffect } from "react";
import type { SharedLeg } from "@/lib/share";

/**
 * A page opened with ?slip=<code> (from a share link) resolves the slip once and hands
 * the legs to the caller, then drops the param so a reload does not do it twice.
 */
export function useSharedSlip(onLegs: (legs: SharedLeg[], vs: string | null) => void) {
  useEffect(() => {
    const u = new URL(window.location.href);
    const code = u.searchParams.get("slip");
    if (!code) return;
    const vs = u.searchParams.get("vs");
    u.searchParams.delete("slip");
    u.searchParams.delete("vs");
    window.history.replaceState(null, "", u);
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
