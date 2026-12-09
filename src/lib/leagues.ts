// The sports and leagues Evens shows as a fixture list. Jupiter prices ~130 leagues;
// these are the ones with enough games and a name a fan recognises. Anything else
// still appears under "everything live" in Chaos mode.

export interface SportGroup {
  id: string;
  name: string;
  /** Person-v-person sports: sides are people, so labels use surnames not abbreviations. */
  people?: boolean;
  leagues: readonly string[];
}

export const SPORTS: readonly SportGroup[] = [
  { id: "football", name: "Football", leagues: ["epl", "ucl", "uel", "elc", "lal", "serc", "bun", "fl1", "mls"] },
  { id: "american", name: "American football", leagues: ["nfl", "cfb"] },
  { id: "basketball", name: "Basketball", leagues: ["nba", "cbb"] },
  { id: "hockey", name: "Ice hockey", leagues: ["nhl"] },
  { id: "fighting", name: "Fighting", people: true, leagues: ["ufc", "boxing"] },
  { id: "tennis", name: "Tennis", people: true, leagues: ["atp", "wta"] },
];

export interface LeagueInfo {
  name: string;
  /** Two-to-four letter code shown where there is no logo. */
  short: string;
  sport: string;
  logo?: string;
}

export const LEAGUE_META: Record<string, LeagueInfo> = {
  epl: { name: "Premier League", short: "PL", sport: "Football", logo: "/leagues/epl.png" },
  ucl: { name: "Champions League", short: "UCL", sport: "Football", logo: "/leagues/ucl.png" },
  uel: { name: "Europa League", short: "UEL", sport: "Football" },
  elc: { name: "Championship", short: "EFL", sport: "Football" },
  lal: { name: "La Liga", short: "LAL", sport: "Football" },
  serc: { name: "Serie A", short: "SA", sport: "Football" },
  bun: { name: "Bundesliga", short: "BUN", sport: "Football" },
  fl1: { name: "Ligue 1", short: "L1", sport: "Football" },
  mls: { name: "MLS", short: "MLS", sport: "Football" },
  nfl: { name: "NFL", short: "NFL", sport: "American football", logo: "/leagues/nfl.png" },
  cfb: { name: "College football", short: "CFB", sport: "American football" },
  nba: { name: "NBA", short: "NBA", sport: "Basketball", logo: "/leagues/nba.png" },
  cbb: { name: "College basketball", short: "CBB", sport: "Basketball" },
  nhl: { name: "NHL", short: "NHL", sport: "Ice hockey", logo: "/leagues/nhl.png" },
  ufc: { name: "UFC", short: "UFC", sport: "Fighting" },
  boxing: { name: "Boxing", short: "BOX", sport: "Fighting" },
  atp: { name: "ATP", short: "ATP", sport: "Tennis" },
  wta: { name: "WTA", short: "WTA", sport: "Tennis" },
  // The long tail: leagues Jupiter prices that are not in the fixture list, so the tape and shared
  // slips read as names rather than codes. Not in SPORTS, so they never appear as favourites.
  "atp-doubles": { name: "ATP Doubles", short: "ATP", sport: "Tennis" },
  "wta-doubles": { name: "WTA Doubles", short: "WTA", sport: "Tennis" },
  itf: { name: "ITF Tour", short: "ITF", sport: "Tennis" },
  ch: { name: "ATP Challenger", short: "CH", sport: "Tennis" },
  ucol: { name: "Conference League", short: "UECL", sport: "Football" },
  acl2: { name: "AFC Champions League Two", short: "ACL2", sport: "Football" },
  aseanc: { name: "ASEAN Club Championship", short: "ASN", sport: "Football" },
  isp: { name: "Indian Super League", short: "ISL", sport: "Football" },
  ukr1: { name: "Ukrainian Premier League", short: "UPL", sport: "Football" },
  idn1: { name: "Liga 1 Indonesia", short: "IDN", sport: "Football" },
  enl: { name: "National League", short: "NL", sport: "Football" },
  sea: { name: "Serie A", short: "SA", sport: "Football" },
  bknbl: { name: "NBL", short: "NBL", sport: "Basketball" },
  bkvtb: { name: "VTB United League", short: "VTB", sport: "Basketball" },
  modus: { name: "MODUS Super Series", short: "MSS", sport: "Darts" },
  pdc: { name: "PDC", short: "PDC", sport: "Darts" },
  setkameua: { name: "Setka Cup", short: "SET", sport: "Table tennis" },
  setkamecz: { name: "Setka Cup", short: "SET", sport: "Table tennis" },
  setkamemd: { name: "Setka Cup", short: "SET", sport: "Table tennis" },
  chess: { name: "Chess", short: "CHS", sport: "Chess" },
  crint: { name: "International cricket", short: "CRI", sport: "Cricket" },
  f1: { name: "Formula 1", short: "F1", sport: "Motorsport" },
  esports: { name: "Esports", short: "ESP", sport: "Esports" },
  csgo: { name: "Counter-Strike", short: "CS", sport: "Esports" },
  lol: { name: "League of Legends", short: "LOL", sport: "Esports" },
  dota2: { name: "Dota 2", short: "DOTA", sport: "Esports" },
  valorant: { name: "Valorant", short: "VAL", sport: "Esports" },
};

/** Long-tail leagues where the sides are people, so titles are cleaned like tennis: "Event: A vs B (round)". */
const PEOPLE_LEAGUES = new Set(["atp-doubles", "wta-doubles", "itf", "ch", "modus", "pdc", "setkameua", "setkamecz", "setkamemd", "chess"]);

/** Every league in the catalogue, in sport order. */
export const FEED_LEAGUES: readonly string[] = SPORTS.flatMap((s) => s.leagues);

/** What a first-time visitor gets before choosing favourites. */
export const DEFAULT_LEAGUES: readonly string[] = ["epl", "ucl", "nfl", "nba", "nhl"];

export function leagueMeta(id: string): LeagueInfo {
  return LEAGUE_META[id] ?? { name: id.toUpperCase(), short: id.slice(0, 4).toUpperCase(), sport: "Other" };
}

export function sportOf(league: string): SportGroup | null {
  return SPORTS.find((s) => s.leagues.includes(league)) ?? null;
}

/** Person-v-person league, in the fixture list or the long tail. */
export function isPeopleLeague(league: string): boolean {
  return !!sportOf(league)?.people || PEOPLE_LEAGUES.has(league);
}

/** Sides in people sports are shown by surname: "Ian Machado Garry" -> "Garry". */
export function sideLabel(league: string, name: string, abbr: string | null): string {
  if (isPeopleLeague(league)) {
    const parts = name.trim().split(/\s+/);
    const last = parts[parts.length - 1];
    return /^(jr|sr|ii|iii)\.?$/i.test(last) && parts.length > 1 ? parts[parts.length - 2] : last;
  }
  return abbr ?? name;
}

/** "Chelsea FC" -> "Chelsea", "AFC Bournemouth" -> "Bournemouth", "RC Celta de Vigo" -> "Celta de Vigo". */
export function shortName(name: string): string {
  return name
    .replace(/^(FC|AFC|CF|SC|RC|RCD|SV|VfB|VfL|SS|AS|AC|US|UD|CD|SD|BSC|TSG|1\.\s?FC|1\.\s?FSV)\s+/i, "")
    .replace(/\s+(FC|AFC|CF|SC|FK|BC|BK|CFC|SAD)$/i, "")
    .trim() || name;
}

/**
 * Fight and tennis titles arrive as "UFC Fight Night: A vs. B (Welterweight, Main Card)"
 * or "Soma Bay 2: A vs B". The card wants "A v B".
 */
export function cleanTitle(league: string, title: string): string {
  let t = title.replace(" vs. ", " v ").replace(" vs ", " v ");
  if (isPeopleLeague(league)) {
    t = t.replace(/^[^:]{0,60}:\s+/, "").replace(/\s*\([^)]*\)\s*$/, "");
  } else if (t.includes(" v ")) {
    t = t.split(" v ").map(shortName).join(" v ");
  }
  return t;
}
