"use client";

import { useState } from "react";
import { sharePath, type SlipRef } from "@/lib/share";

/**
 * Share a slip: the system share sheet where there is one (phones), else the link goes to
 * the clipboard. The link opens the slip pre-filled for whoever taps it.
 */
export function ShareButton({
  legs,
  text,
  label = "Share",
  className = "",
  owner,
  tx,
  order,
  href,
}: {
  legs: readonly SlipRef[];
  /** The wallet that holds the pick: the share page shows it as a verified receipt. */
  owner?: string | null;
  /** The fill signature, when this client signed it. */
  tx?: string | null;
  /** Jupiter's combo order id, when this client placed the combo: the share page checks the order record. */
  order?: string | null;
  /** A whole path to share instead of the slip's. */
  href?: string;
  /** The sentence next to the link in the share sheet. */
  text: string;
  label?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const q = new URLSearchParams();
    if (owner) q.set("w", owner);
    if (tx) q.set("tx", tx);
    if (order) q.set("o", order);
    const qs = q.size ? `?${q}` : "";
    const url = `${window.location.origin}${href ?? `${sharePath(legs)}${qs}`}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Evens", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setState("copied");
    } catch (err) {
      // Dismissing the share sheet rejects too; that is not a failure.
      if ((err as Error)?.name === "AbortError") return;
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 1800);
  };
  return (
    <button
      onClick={share}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-xs font-semibold text-fg hover:bg-raised ${className}`}
      title="Share this slip"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
        <path d="M12 3v13M7 8l5-5 5 5" />
      </svg>
      {state === "copied" ? "Link copied" : state === "failed" ? "Couldn't share" : label}
    </button>
  );
}
