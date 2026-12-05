// Server-only client for the Jupiter Prediction API with a small TTL cache so a
// page full of pollers never exceeds the keyless limit (0.5 req/s; 1 req/s with a free key).
import "server-only";

const BASE = process.env.JUP_PREDICTION_BASE ?? "https://api.jup.ag/prediction/v1";
const API_KEY = process.env.JUP_API_KEY || undefined;

type Entry = { expires: number; body: unknown; status: number; stale?: boolean };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry>>();

// Keep a last-good copy this long so a rate limit or outage degrades to slightly old data
// instead of an error page.
const STALE_KEEP_MS = 10 * 60_000;

// Space outgoing Jupiter calls so a page that fires a dozen queries at once does not
// trip the per-second limit. One lane, a small gap between calls.
const MIN_GAP_MS = Number(process.env.JUP_MIN_GAP_MS ?? 150);
let lane: Promise<unknown> = Promise.resolve();
let lastSent = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = lane.then(async () => {
    const wait = lastSent + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastSent = Date.now();
    return fn();
  });
  lane = run.catch(() => undefined);
  return run;
}

async function fetchOnce(url: string) {
  // A hung upstream call must not hold the lane: every call gives up after 10s.
  return throttled(() => fetch(url, { headers: API_KEY ? { "x-api-key": API_KEY } : {}, cache: "no-store", signal: AbortSignal.timeout(10_000) }));
}

export async function jupGet(path: string, ttlMs: number): Promise<Entry> {
  const url = `${BASE}${path}`;
  const now = Date.now();
  const hit = cache.get(url);
  if (hit && hit.expires > now) return hit;
  const pending = inflight.get(url);
  if (pending) return pending;

  const p = (async () => {
    let res = await fetchOnce(url);
    for (let attempt = 0; res.status === 429 && attempt < 2; attempt++) {
      // Back off and retry; keyless Jupiter is 0.5 req/s, keyed is a few.
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      res = await fetchOnce(url);
    }
    const body = await res.json().catch(() => ({ error: "bad json" }));
    const failed = res.status === 429 || res.status >= 500;
    const lastGood = cache.get(url);
    if (failed && lastGood?.status === 200 && lastGood.expires + STALE_KEEP_MS > Date.now()) {
      // Serve the last good body briefly rather than the error.
      const stale: Entry = { ...lastGood, stale: true, expires: Date.now() + 3000 };
      cache.set(url, stale);
      return stale;
    }
    const entry: Entry = {
      expires: Date.now() + (res.ok ? ttlMs : 2000),
      body: failed ? { message: res.status === 429 ? "Jupiter is rate-limiting requests right now." : "Jupiter's API is having trouble." } : body,
      status: res.status,
    };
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
    headers: { "cache-control": "no-store", ...(entry.stale ? { "x-gameday-stale": "1" } : {}) },
  });
}

const PUBKEY_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isPubkey = (s: string | null): s is string => !!s && PUBKEY_RE.test(s);
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const isId = (s: string | null): s is string => !!s && ID_RE.test(s);
