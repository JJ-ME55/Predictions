// Chaos session state: stake, cap, armed flag, league filter and every pick made.
// External store (useSyncExternalStore) persisted to localStorage so a reload keeps the session.
import { addLeg, DEFAULT_CAP, DEFAULT_LEAGUES, type ComboRecord, type Pick, type SlipLeg, type Stake } from "./chaos";

export interface ChaosSession {
  stake: Stake;
  cap: number;
  armed: boolean;
  /** Everything Jupiter has live, any sport. Overrides `leagues`. */
  allSports: boolean;
  /** Favourite leagues: what the board and the feed show. Empty behaves like the defaults. */
  leagues: string[];
  /** Favourites were chosen (or the first-run sheet dismissed) at least once. */
  onboarded: boolean;
  picks: Pick[];
  /** Event ids swiped away (any direction) this session, so they do not come back. */
  seen: string[];
  /** Combo mode: swipes add legs to the slip instead of placing single orders. */
  comboMode: boolean;
  slip: SlipLeg[];
  combos: ComboRecord[];
}

const KEY = "gameday.chaos.v1";
const EMPTY: ChaosSession = { stake: 5, cap: DEFAULT_CAP, armed: false, allSports: false, leagues: [...DEFAULT_LEAGUES], onboarded: false, picks: [], seen: [], comboMode: false, slip: [], combos: [] };

let state: ChaosSession | undefined;
const listeners = new Set<() => void>();

function read(): ChaosSession {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const j = JSON.parse(raw) as Partial<ChaosSession>;
    // Never reload armed: every session starts safe.
    return { ...EMPTY, ...j, armed: false, picks: j.picks ?? [], seen: j.seen ?? [], leagues: j.leagues?.length ? j.leagues : [...DEFAULT_LEAGUES], onboarded: !!j.onboarded, slip: j.slip ?? [], combos: j.combos ?? [], comboMode: !!j.comboMode };
  } catch {
    return EMPTY;
  }
}

export function getSession(): ChaosSession {
  if (state === undefined) state = read();
  return state;
}
export const getServerSession = (): ChaosSession => EMPTY;

function commit(next: ChaosSession) {
  state = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ ...next, seen: next.seen.slice(-300) }));
    } catch {
      /* quota: in-memory only */
    }
  }
  for (const l of listeners) l();
}

export function update(patch: Partial<ChaosSession> | ((s: ChaosSession) => Partial<ChaosSession>)) {
  const cur = getSession();
  commit({ ...cur, ...(typeof patch === "function" ? patch(cur) : patch) });
}

export function addPick(p: Pick) {
  update((s) => ({ picks: [p, ...s.picks], seen: [...s.seen, p.eventId] }));
}

export function patchPick(id: string, patch: Partial<Pick>) {
  update((s) => ({ picks: s.picks.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
}

export function markSeen(eventId: string) {
  update((s) => (s.seen.includes(eventId) ? {} : { seen: [...s.seen, eventId] }));
}

/** Forget swiped-away cards so the deck refills. Picks are kept. */
export function resetDeck() {
  update({ seen: [] });
}

export function clearSession() {
  commit({ ...EMPTY });
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Dollars already committed this session (live and demo, failed excluded). */
export function spent(s: ChaosSession): number {
  return s.picks.reduce((t, p) => (p.status === "failed" ? t : t + p.stake), 0);
}

export function toggleLeague(id: string) {
  update((s) => {
    const has = s.leagues.includes(id);
    const next = has ? s.leagues.filter((l) => l !== id) : [...s.leagues, id];
    return { leagues: next, allSports: false };
  });
}

/** Set every league of one sport on or off at once. */
export function setLeagues(ids: readonly string[], on: boolean) {
  update((s) => {
    const rest = s.leagues.filter((l) => !ids.includes(l));
    return { leagues: on ? [...rest, ...ids] : rest, allSports: false };
  });
}

export function finishOnboarding() {
  update((s) => ({ onboarded: true, leagues: s.leagues.length ? s.leagues : [...DEFAULT_LEAGUES] }));
}

export function addSlipLeg(leg: SlipLeg) {
  update((s) => ({ slip: addLeg(s.slip, leg), seen: s.seen.includes(leg.eventId) ? s.seen : [...s.seen, leg.eventId] }));
}

export function removeSlipLeg(marketId: string) {
  update((s) => ({ slip: s.slip.filter((l) => l.marketId !== marketId) }));
}

export function clearSlip() {
  update({ slip: [] });
}

export function addCombo(c: ComboRecord) {
  update((s) => ({ combos: [c, ...s.combos], slip: [] }));
}

export function patchCombo(id: string, patch: Partial<ComboRecord>) {
  update((s) => ({ combos: s.combos.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
}
