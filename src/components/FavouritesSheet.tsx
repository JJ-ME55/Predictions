"use client";

// Choose favourite leagues, grouped by sport. Shown once on first visit and again from
// the league button in Chaos mode. Favourites drive the board's fixture list and the deck.
import { LEAGUE_META, SPORTS } from "@/lib/leagues";
import { finishOnboarding, setLeagues, toggleLeague, update, type ChaosSession } from "@/lib/chaosStore";
import { LeagueBadge } from "./LeagueBadge";

export function FavouritesSheet({
  session,
  liveCount,
  firstRun,
  onClose,
}: {
  session: ChaosSession;
  liveCount?: number;
  /** First visit: bigger welcome, no "everything live" option. */
  firstRun?: boolean;
  onClose: () => void;
}) {
  const on = (l: string) => !session.allSports && session.leagues.includes(l);
  const done = () => {
    finishOnboarding();
    onClose();
  };
  const count = session.allSports ? 0 : session.leagues.length;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={done}>
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-2xl border border-line-strong bg-card" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 pt-5">
          <h3 className="display text-3xl font-bold leading-none">{firstRun ? "What do you follow?" : "Your leagues"}</h3>
          <p className="mt-1 text-xs text-mute">
            {firstRun ? "The big five are ticked. Add or drop leagues, or skip and change them any time from “+ Leagues”." : "Live games first, the one ending soonest on top."}
          </p>
        </div>
        <div className="mt-3 flex-1 overflow-y-auto px-5 pb-2">
          {SPORTS.map((sport) => {
            const allOn = sport.leagues.every(on);
            return (
              <section key={sport.id} className="mb-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <h4 className="text-[11px] font-semibold uppercase tracking-widest text-mute">{sport.name}</h4>
                  <button onClick={() => setLeagues(sport.leagues, !allOn)} className="num text-[11px] text-dim hover:text-fg">
                    {allOn ? "none" : "all"}
                  </button>
                </div>
                <ul className="grid grid-cols-2 gap-1.5">
                  {sport.leagues.map((l) => {
                    const active = on(l);
                    return (
                      <li key={l}>
                        <button
                          onClick={() => toggleLeague(l)}
                          aria-pressed={active}
                          className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-[13px] leading-tight ${
                            active ? "border-fg bg-fg text-bg" : "border-line bg-raised text-dim hover:text-fg"
                          }`}
                        >
                          <LeagueBadge league={l} size={22} className={active ? "border-bg/30" : ""} />
                          <span className="font-semibold">{LEAGUE_META[l].name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {!firstRun ? (
            <button
              onClick={() => update({ allSports: !session.allSports })}
              className={`mb-2 flex h-12 w-full items-center justify-between rounded-xl border px-3 text-sm ${
                session.allSports ? "border-fg bg-fg text-bg" : "border-line bg-raised text-dim"
              }`}
            >
              <span>Every live game, any sport</span>
              {liveCount != null ? <span className="num text-xs">{liveCount} live</span> : null}
            </button>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          {firstRun ? (
            <button onClick={done} className="h-10 px-2 text-sm text-dim hover:text-fg">
              Skip for now
            </button>
          ) : (
            <span className="num text-xs text-mute">{session.allSports ? "all sports" : `${count} ${count === 1 ? "league" : "leagues"}`}</span>
          )}
          <button onClick={done} disabled={!session.allSports && count === 0} className="h-10 rounded-lg bg-live px-5 text-sm font-semibold text-bg disabled:opacity-40">
            {firstRun ? "Show me games" : "Done"}
          </button>
        </div>
      </div>
    </div>
  );
}
