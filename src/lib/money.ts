import type { MicroUsd } from "./types";

/** Micro USD ("1000000" = $1) to a JS number of dollars. */
export function usd(v: MicroUsd | null | undefined): number {
  if (v == null) return 0;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? n / 1_000_000 : 0;
}

export function fmtUsd(n: number, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const abs = Math.abs(n);
  let body: string;
  if (opts.compact && abs >= 1_000_000) body = `$${(abs / 1_000_000).toFixed(1)}M`;
  else if (opts.compact && abs >= 10_000) body = `$${(abs / 1_000).toFixed(1)}k`;
  else body = `$${abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (n < 0) return `-${body}`;
  return opts.sign && n > 0 ? `+${body}` : body;
}

/** Price in micro USD to cents string, e.g. 640000 -> "64¢". */
export function cents(v: MicroUsd | null | undefined): string {
  if (v == null) return "—";
  const c = Math.round(usd(v) * 100);
  return `${c}¢`;
}

export function fmtPct(p: number): string {
  if (!Number.isFinite(p)) return "";
  return `${p > 0 ? "+" : ""}${p.toFixed(1)}%`;
}
