// Which wallet the board is showing. Persisted to localStorage and mirrored in ?w=.
// Exposed as an external store so components read it with useSyncExternalStore.
const KEY = "gameday.owner";
let owner: string | null | undefined; // undefined = not yet read from the browser
const listeners = new Set<() => void>();

function readInitial(): string | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("w");
  return fromUrl ?? window.localStorage.getItem(KEY);
}

export function getOwner(): string | null {
  if (owner === undefined) owner = readInitial();
  return owner;
}

export function getServerOwner(): string | null {
  return null;
}

export function setOwner(pk: string | null) {
  owner = pk;
  if (typeof window !== "undefined") {
    const u = new URL(window.location.href);
    if (pk) {
      window.localStorage.setItem(KEY, pk);
      u.searchParams.set("w", pk);
    } else {
      window.localStorage.removeItem(KEY);
      u.searchParams.delete("w");
    }
    window.history.replaceState(null, "", u);
  }
  for (const l of listeners) l();
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
