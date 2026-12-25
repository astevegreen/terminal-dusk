// The influence rules (docs/design/map-and-points.md, "Influence"): who controls a country, whether a side may
// place one influence there and at what cost, and adding and removing influence, which always stops at 0.
// controller and placementCost read only the public state, so the app and AI can call them on a view.
import { closedRegions } from "./closedRegions.ts";
import { otherSide, SIDES } from "./types.ts";
import type { Country, CountryId, GameState, InfluenceEntry, PublicState, Side } from "./types.ts";

/**
 * Where each country ID last stood in a country list. The AI looks up every country many times in each state (#1055),
 * and every answer copies the state, so the index is kept across copies of the same map. It is only a guess: every
 * use checks the ID at the position, and makes a new index from the list when it is wrong. A map never names a
 * country twice (mapChecks.ts), so a checked position is the one a search would find.
 */
let lastIndex = new Map<CountryId, number>();

function positionIn(countries: readonly Country[], country: CountryId): number | undefined {
  const guess = lastIndex.get(country);
  if (guess !== undefined && countries[guess]?.id === country) return guess;
  const index = new Map<CountryId, number>();
  countries.forEach((c, i) => {
    if (!index.has(c.id)) index.set(c.id, i); // the first, as a search finds it
  });
  lastIndex = index;
  const at = index.get(country);
  return at !== undefined && countries[at]?.id === country ? at : undefined;
}

/** `country`'s entry in `influence`: the one at `at` (influence is kept in the map's order), else the first found. */
function entryOf(
  influence: readonly InfluenceEntry[],
  country: CountryId,
  at: number | undefined,
): InfluenceEntry | undefined {
  const there = at === undefined ? undefined : influence[at];
  return there?.country === country ? there : influence.find((e) => e.country === country);
}

/** The country and its influence entry, or null when the game has no map or does not know `country`. */
function lookup(state: PublicState, country: CountryId): { def: Country; entry: InfluenceEntry } | null {
  const countries = state.map?.countries;
  if (countries === undefined || state.influence === undefined) return null;
  const at = positionIn(countries, country);
  const found = at === undefined ? undefined : countries[at];
  const def = found?.id === country ? found : countries.find((c) => c.id === country);
  const entry = entryOf(state.influence, country, at);
  return def === undefined || entry === undefined ? null : { def, entry };
}

/** Who controls `entry`'s country of stability `stability`, or null. */
function controlOf(entry: InfluenceEntry, stability: number): Side | null {
  for (const side of SIDES) {
    const own = entry[side];
    if (own >= stability && own >= entry[otherSide(side)] + stability) return side;
  }
  return null;
}

/**
 * The side that controls `country`: its influence there is at least the stability and at least the rival's
 * influence plus the stability. Null when nobody does, the game has no map, or the country is unknown.
 */
export function controller(state: PublicState, country: CountryId): Side | null {
  const found = lookup(state, country);
  return found === null ? null : controlOf(found.entry, found.def.stability);
}

/** One country of the map with its influence entry (undefined when the state has none) and who controls it. */
export type CountryStanding = { def: Country; entry: InfluenceEntry | undefined; held: Side | null };

/**
 * Every country of the map, in the map's order, with its influence and its controller: what `controller` says of each,
 * in one pass, for callers that need the whole map (the AI's board score). Empty when the game has no map.
 */
export function standings(state: PublicState): CountryStanding[] {
  const influence = state.influence ?? [];
  return (state.map?.countries ?? []).map((def, at) => {
    const entry = entryOf(influence, def.id, at);
    return { def, entry, held: entry === undefined ? null : controlOf(entry, def.stability) };
  });
}

/**
 * What one influence costs `side` in `country`, as the state is now: null (not allowed) unless the side has
 * influence there or in a neighbour, or the country is next to the side's home box; then 2 if the rival
 * controls the country, otherwise 1. Null too when the game has no map or the country is unknown. In the opening
 * before turn 1 (opening.ts) it is 1 in the side's own opening list and null anywhere else. `flatCost` (a card's step,
 * PlaceRule) makes it 1 wherever it is allowed.
 */
export function placementCost(state: PublicState, side: Side, country: CountryId, flatCost = false): 1 | 2 | null {
  const found = lookup(state, country);
  if (found === null || state.map === undefined) return null;
  if (state.opening !== undefined) return state.opening.countries[side].includes(country) ? 1 : null;
  const { def } = found;
  const influence = state.influence ?? [];
  const hasIn = (id: CountryId): boolean =>
    (entryOf(influence, id, positionIn(state.map!.countries, id))?.[side] ?? 0) > 0;
  const reachable = hasIn(country) || def.neighbours.some(hasIn) || state.map.homeBox[side].includes(country);
  if (!reachable) return null;
  return costOf(found, side, flatCost);
}

/**
 * The countries `side` may place in as the state is now, in the map's order: those where placementCost is not
 * null. A play that spends points on placing fixes this list when it starts (owner, 26 Oct, #315 option a).
 */
export function reachable(state: PublicState, side: Side): CountryId[] {
  const { map, influence } = state;
  if (map === undefined || influence === undefined) return [];
  const known = map.countries.filter((c, at) => entryOf(influence, c.id, at) !== undefined);
  if (state.opening !== undefined) {
    const list = state.opening.countries[side];
    return known.map((c) => c.id).filter((id) => list.includes(id));
  }
  const present = new Set(influence.filter((e) => e[side] > 0).map((e) => e.country));
  const home = map.homeBox[side];
  // The same reach as placementCost's, read in one pass: every action menu asks for the whole map.
  const reach = (c: Country): boolean =>
    present.has(c.id) || c.neighbours.some((id) => present.has(id)) || home.includes(c.id);
  return known.filter(reach).map((c) => c.id);
}

/**
 * The countries of `countries` (the list fixed when the play started) where `side` can still afford one
 * influence with `points` left: 2 where the rival controls the country now, otherwise 1, or always 1 with
 * `flatCost`. Kept in list order.
 */
export function affordable(
  state: PublicState,
  side: Side,
  countries: readonly CountryId[],
  points: number,
  flatCost = false,
): CountryId[] {
  return countries.filter((id) => canAfford(state, side, id, points, flatCost));
}

/** Whether `side` can still afford one influence in `country` with `points` left: what `affordable` asks of each. */
export function canAfford(
  state: PublicState,
  side: Side,
  country: CountryId,
  points: number,
  flatCost = false,
): boolean {
  const found = lookup(state, country);
  return found !== null && costOf(found, side, flatCost) <= points;
}

/**
 * The countries `side` may realign in as the state is now, in the map's order: those where the rival has
 * influence (docs/design/map-and-points.md, "Points and actions") and whose region Escalation has not closed
 * ("Thresholds close regions"). A realignment needs no adjacency.
 */
export function realignTargets(state: PublicState, side: Side): CountryId[] {
  const rival = otherSide(side);
  const closed = closedRegions(state);
  const open = (id: CountryId): boolean => {
    const region = lookup(state, id)?.def.region;
    return region !== undefined && !closed.includes(region);
  };
  return (state.influence ?? []).filter((e) => e[rival] > 0 && open(e.country)).map((e) => e.country);
}

/** What one influence costs `side` in `country` now, reach aside: 2 if the rival controls it and not `flatCost`, else 1. */
export function costNow(state: PublicState, side: Side, country: CountryId, flatCost = false): 1 | 2 {
  const found = lookup(state, country);
  return found === null ? 1 : costOf(found, side, flatCost);
}

/** costNow for a country already looked up. */
const costOf = ({ def, entry }: { def: Country; entry: InfluenceEntry }, side: Side, flatCost: boolean): 1 | 2 =>
  !flatCost && controlOf(entry, def.stability) === otherSide(side) ? 2 : 1;

/** `state` with `side`'s count in `country` set by `change`, or `state` itself when nothing may change. */
function changeInfluence(
  state: GameState,
  side: Side,
  country: CountryId,
  n: number,
  change: (current: number) => number,
): GameState {
  if (!Number.isInteger(n) || n < 0 || lookup(state.public, country) === null) return state;
  const influence = state.public.influence!.map((e) => (e.country === country ? { ...e, [side]: change(e[side]) } : e));
  return { ...state, public: { ...state.public, influence } };
}

/** `state` with `side`'s influence in `country` raised by `n`. Unchanged for no map, an unknown country or a bad n. */
export function addInfluence(state: GameState, side: Side, country: CountryId, n: number): GameState {
  return changeInfluence(state, side, country, n, (current) => current + n);
}

/** `state` with `side`'s influence in `country` lowered by `n`, stopping at 0. Unchanged as for addInfluence. */
export function removeInfluence(state: GameState, side: Side, country: CountryId, n: number): GameState {
  return changeInfluence(state, side, country, n, (current) => Math.max(0, current - n));
}
