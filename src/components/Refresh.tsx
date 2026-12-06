"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-renders a server page on an interval: scores and marks move while a game is on. */
export function Refresh({ everyMs = 15_000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), everyMs);
    return () => window.clearInterval(id);
  }, [router, everyMs]);
  return null;
}
