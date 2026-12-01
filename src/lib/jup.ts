// Server-only client for the Jupiter Prediction API with a small TTL cache so a
// page full of pollers never exceeds the keyless limit (0.5 req/s; 1 req/s with a free key).
import "server-only";

const BASE = process.env.JUP_PREDICTION_BASE ?? "https://api.jup.ag/prediction/v1";
const API_KEY = process.env.JUP_API_KEY;

type Entry = { expires: number; body: unknown; status: number };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry>>();

export async function jupGet(path: string, ttlMs: number): Promise<Entry> {
  const url = `${BASE}${path}`;
  const now = Date.now();
  const hit = cache.get(url);
  if (hit && hit.expires > now) return hit;
  const pending = inflight.get(url);
  if (pending) return pending;

  const p = (async () => {
    const res = await fetch(url, {
      headers: API_KEY ? { "x-api-key": API_KEY } : {},
      cache: "no-store",
    });
    const body = await res.json().catch(() => ({ error: "bad json" }));
    const entry: Entry = { expires: Date.now() + (res.ok ? ttlMs : 2000), body, status: res.status };
    cache.set(url, entry);
    if (cache.size > 500) {
      const oldest = [...cache.entries()].sort((a, b) => a[1].expires - b[1].expires).slice(0, 100);
      for (const [k] of oldest) cache.delete(k);
    }
    return entry;
  })().finally(() => inflight.delete(url));
  inflight.set(url, p);
  return p;
}

/** Uncached write-style call (order build, execute, close, claim). Returns Jupiter's body and status as-is. */
export async function jupSend(path: string, method: "POST" | "DELETE", body: unknown): Promise<Entry> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "content-type": "application/json", ...(API_KEY ? { "x-api-key": API_KEY } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({ error: "bad json" }));
  return { expires: 0, body: json, status: res.status };
}

export function respond(entry: Entry) {
  return Response.json(entry.body, {
    status: entry.status,
    headers: { "cache-control": "no-store" },
  });
}

const PUBKEY_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isPubkey = (s: string | null): s is string => !!s && PUBKEY_RE.test(s);
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const isId = (s: string | null): s is string => !!s && ID_RE.test(s);
