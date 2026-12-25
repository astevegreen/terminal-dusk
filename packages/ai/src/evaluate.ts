// The Medium tier's board evaluation: how good the map is for a side, in era-end region scoring terms
// (docs/design/map-and-points.md, "Scoring"). Reads only the public state, so it works on a view or a guessed state.
import { closedRegions, controller, standings } from "@terminal-dusk/engine";
import type {
  Country,
  CountryId,
  CountryStanding,
  EraId,
  InfluenceEntry,
  MapScoring,
  PublicState,
  RegionAmounts,
  RegionId,
  Side,
} from "@terminal-dusk/engine";
import { techLean } from "./ruleNumbers.ts";
import type { MediumWeights } from "./types.ts";

export const otherSide = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** What each controlled battleground adds to its region's score (the engine's BATTLEGROUND_POINT). */
const BATTLEGROUND_POINT = 1;

type Held = Map<string, Side | null>;

/** A region's countries counted: how many each side controls, its battlegrounds, and how many of those each controls. */
type Tally = { held: Record<Side, number>; bgs: number; heldBgs: Record<Side, number> };
const emptyTally = (): Tally => ({ held: { lio: 0, sae: 0 }, bgs: 0, heldBgs: { lio: 0, sae: 0 } });

/** Adds one country, controlled by `holder`, to its region's tally. */
function count(tally: Tally, holder: Side | null, battleground: boolean): void {
  if (battleground) tally.bgs += 1;
  if (holder === null) return;
  tally.held[holder] += 1;
  if (battleground) tally.heldBgs[holder] += 1;
}

/** `side`'s points in a region with this tally, the same levels as the engine's era-end scoring. */
function tallyPoints(amounts: RegionAmounts, { held, bgs, heldBgs }: Tally, side: Side): number {
  const rival = otherSide(side);
  const bonus = BATTLEGROUND_POINT * heldBgs[side];
  if (bgs > 0 && heldBgs[side] === bgs) return amounts.all + bonus;
  const moreBgs = bgs === 0 || heldBgs[side] > heldBgs[rival];
  if (held[side] > held[rival] && moreBgs) return amounts.ahead + bonus;
  return held[side] > 0 ? amounts.present + bonus : 0;
}

/** Each side's points in one region, the same levels as the engine's era-end scoring. */
export function regionPoints(
  amounts: RegionAmounts,
  countries: Country[],
  held: Held,
  bgs: Set<string>,
): Record<Side, number> {
  const tally = emptyTally();
  for (const c of countries) if (c.region === amounts.region) count(tally, held.get(c.id) ?? null, bgs.has(c.id));
  return { lio: tallyPoints(amounts, tally, "lio"), sae: tallyPoints(amounts, tally, "sae") };
}

/** The share (0 to 1) of the way `side` is to controlling `country`: its influence over the stability it needs. */
export function controlProgress(pub: PublicState, country: Country, side: Side): number {
  return progressOf(
    pub.influence?.find((e) => e.country === country.id),
    country,
    side,
  );
}

/** controlProgress from `country`'s influence entry, already found. */
function progressOf(entry: InfluenceEntry | undefined, country: Country, side: Side): number {
  if (entry === undefined) return 0;
  const own = entry[side];
  const lead = own - entry[otherSide(side)];
  return Math.max(0, Math.min(own, lead, country.stability)) / country.stability;
}

/** How much a region's terms count: more when it is closed, half as much more when it closes at the next level. */
export function regionFactor(pub: PublicState, region: RegionId, weights: MediumWeights): number {
  const closed = closedRegions(pub);
  return factorOf(region, closed, pub.map?.closingOrder[closed.length], weights);
}

/** regionFactor with the closed regions and the one that closes `next` already read. */
function factorOf(
  region: RegionId,
  closed: readonly RegionId[],
  next: RegionId | undefined,
  weights: MediumWeights,
): number {
  if (closed.includes(region)) return 1 + weights.closed;
  return next === region ? 1 + weights.closed / 2 : 1;
}

/**
 * What the powers `side` holds are worth (docs/design/tech-race.md, "What each step gives"): the side the marker
 * leans towards holds its step and every step below it. Networks and Orbit (step 1) and AI (step 2) are fixed by
 * number, as in the engine; Hypersonics' extra play is the track's `escalateAt` step and the opening order its last.
 */
function powersValue(lean: number, escalateAt: number, steps: number, weights: MediumWeights): number {
  const powers: [number, number][] = [
    [1, weights.techRealign],
    [2, weights.techIntervene],
    [escalateAt, weights.techExtraPlay],
    [steps, weights.techOpening],
  ];
  return powers.reduce((sum, [step, weight]) => sum + (Math.abs(lean) >= step ? weight : 0), 0);
}

/**
 * How good the tech race is for `side` (docs/design/tech-race.md): `tech` per step the marker leans its way (a rival
 * lead counts against it), the powers the leading side holds (powersValue; the rival's against it), `techBonus` for
 * holding a first-there +1 (the rival's against it), and one era-end region point for holding the track's end,
 * Quantum Computing, which moves the score track 1 at each era's end. 0 with no tech race.
 */
export function techValue(pub: PublicState, side: Side, weights: MediumWeights): number {
  const race = pub.techRace;
  const track = pub.map?.techRace;
  if (race === undefined || track === undefined) return 0;
  const steps = track.steps.length;
  const lean = techLean(pub, side);
  const holds = (s: Side): number => (race.bonus.includes(s) ? 1 : 0);
  const end = Math.abs(lean) === steps ? Math.sign(lean) : 0;
  const powers = Math.sign(lean) * powersValue(lean, track.escalateAt, steps, weights);
  return (
    weights.tech * lean + powers + weights.techBonus * (holds(side) - holds(otherSide(side))) + weights.region * end
  );
}

/**
 * The share of a region lead of `net` scoring points that counts (A6, #1162): one era scoring moves the track at most
 * `maxMove` steps (the engine's cap, #1096), so the lead up to the cap counts in full and the rest only at `later`, as
 * the control it stands for still helps in the next era. 1 with no cap or a lead within it.
 */
export function capShare(net: number, maxMove: number | undefined, later: number): number {
  const lead = Math.abs(net);
  if (maxMove === undefined || lead <= maxMove) return 1;
  return (maxMove + later * (lead - maxMove)) / lead;
}

type GameMap = NonNullable<PublicState["map"]>;
/** A map as one era's board score reads it: every region it names, and for each country (in map order) what is fixed. */
type Lay = {
  regions: readonly RegionId[];
  /** Each scoring region's place in `regions`, in the scoring order. */
  scored: readonly number[];
  countries: readonly Spot[];
  /** Each country's place in `countries`. */
  at: ReadonlyMap<CountryId, number>;
};
/** A country's place in Lay.regions, and whether it is a battleground now or only in a later era. */
type Spot = { region: number; now: boolean; later: boolean };

/**
 * Each map's lay by era, kept while the map is in use: the AI scores thousands of boards of one map per decision, and
 * every one of them shares the map object (engine copyState). Nothing writes a map, so a lay never goes stale.
 */
const lays = new WeakMap<GameMap, Map<EraId | undefined, Lay>>();

function layOf(map: GameMap, era: EraId | undefined): Lay {
  const known = lays.get(map) ?? new Map<EraId | undefined, Lay>();
  const kept = known.get(era);
  if (kept !== undefined) return kept;
  // The lists run in era order, so the ones after the current era's are the later eras'; past eras' no longer count.
  const at = map.battlegrounds.findIndex((l) => l.era === era);
  const now = new Set(map.battlegrounds[at]?.countries);
  const later = new Set(map.battlegrounds.slice(at + 1).flatMap((l) => l.countries));
  const scoring = map.scoring?.regions.map((r) => r.region) ?? [];
  const regions = [...new Set([...map.regions.map((r) => r.id), ...scoring, ...map.countries.map((c) => c.region)])];
  const countries = map.countries.map((c) => ({
    region: regions.indexOf(c.region),
    now: now.has(c.id),
    later: later.has(c.id),
  }));
  const scored = scoring.map((region) => regions.indexOf(region));
  const made = { regions, scored, countries, at: new Map(map.countries.map((c, i) => [c.id, i])) };
  known.set(era, made);
  lays.set(map, known);
  return made;
}

/**
 * One board read for `side`, ready to be summed: `countries` and `terms` (termOf) go by country, `tallies` and
 * `factors` (regionFactor) by region; `tech` is the tech race's worth (techValue).
 */
type Board = {
  scoring: MapScoring;
  side: Side;
  weights: MediumWeights;
  lay: Lay;
  countries: readonly CountryStanding[];
  terms: number[];
  tallies: Tally[];
  factors: number[];
  tech: number;
};

/** `pub`'s board as `side` reads it; null on a map with no scoring. */
function readBoard(pub: PublicState, side: Side, weights: MediumWeights): Board | null {
  const { map } = pub;
  if (map?.scoring === undefined) return null;
  const lay = layOf(map, pub.era);
  const closed = closedRegions(pub);
  const next = map.closingOrder[closed.length];
  const factors = lay.regions.map((region) => factorOf(region, closed, next, weights));
  const tallies = lay.regions.map(emptyTally);
  const countries = standings(pub);
  const tech = techValue(pub, side, weights);
  const board: Board = { scoring: map.scoring, side, weights, lay, countries, terms: [], tallies, factors, tech };
  for (const [i, { entry, held }] of countries.entries()) {
    const spot = lay.countries[i]!;
    count(tallies[spot.region]!, held, spot.now);
    board.terms.push(termOf(board, i, entry));
  }
  return board;
}

/** What country `i` with influence `entry` adds: the lead in the progress towards controlling it, a battleground more. */
function termOf(
  { side, weights, lay, countries, factors }: Board,
  i: number,
  entry: InfluenceEntry | undefined,
): number {
  // Where neither side has influence neither leads, so the country adds nothing.
  if (entry === undefined || (entry.lio === 0 && entry.sae === 0)) return 0;
  const { region, now, later } = lay.countries[i]!;
  const { def } = countries[i]!;
  let bg = 0;
  if (now) bg = 1;
  else if (later) bg = weights.later;
  const lead = progressOf(entry, def, side) - progressOf(entry, def, otherSide(side));
  return weights.progress * (1 + weights.battleground * bg) * factors[region]! * lead;
}

/** `board`'s value (boardValue), as if country `at` added `term` and its region stood at `tally` when `at` is given. */
function sumBoard(board: Board, at = -1, term = 0, tally?: Tally): number {
  const { scoring, side, weights, lay, terms, tallies, factors, tech } = board;
  const changed = at < 0 ? -1 : lay.countries[at]!.region;
  let net = 0;
  let weighted = 0;
  for (const [i, amounts] of scoring.regions.entries()) {
    const region = lay.scored[i]!;
    const counted = region === changed && tally !== undefined ? tally : tallies[region]!;
    const lead = tallyPoints(amounts, counted, side) - tallyPoints(amounts, counted, otherSide(side));
    net += lead;
    weighted += factors[region]! * lead;
  }
  // Always added up in the map's order: another order could round differently, and so change a close pick.
  let value = weights.region * weighted * capShare(net, scoring.maxMove, weights.later);
  for (let i = 0; i < terms.length; i++) value += i === at ? term : terms[i]!;
  return value + tech;
}

/**
 * How good the board is for `side`: its lead over the rival in region scoring points as the map stands now (past the
 * era scoring's cap, only at the later weight: capShare), plus
 * its lead in the progress towards controlling countries, a battleground counting more, plus the tech race
 * (techValue). 0 on a map with no scoring.
 */
export function boardValue(pub: PublicState, side: Side, weights: MediumWeights): number {
  const board = readBoard(pub, side, weights);
  return board === null ? 0 : sumBoard(board);
}

/**
 * boardValue for a board that differs from `pub` in one country: a function from the country and the influence each
 * side gains there (below 0 for a loss) to the very number boardValue gives that board. The rest of the map is read
 * once, so trying every country costs little more than one board.
 */
export function boardValueWith(
  pub: PublicState,
  side: Side,
  weights: MediumWeights,
): (country: CountryId, gain: Record<Side, number>) => number {
  const board = readBoard(pub, side, weights);
  if (board === null) return () => 0;
  const before = sumBoard(board);
  const probe: PublicState = { ...pub };
  return (country, gain) => {
    const at = board.lay.at.get(country);
    const was = at === undefined ? undefined : board.countries[at];
    if (at === undefined || was?.entry === undefined) return before;
    const entry = { ...was.entry, lio: was.entry.lio + gain.lio, sae: was.entry.sae + gain.sae };
    probe.influence = [entry];
    const spot = board.lay.countries[at]!;
    const tally = recount(board.tallies[spot.region]!, was.held, controller(probe, country), spot.now);
    return sumBoard(board, at, termOf(board, at, entry), tally);
  };
}

/** A copy of `tally` with one of its countries, a battleground or not, held by `now` instead of `was`. */
function recount(tally: Tally, was: Side | null, now: Side | null, battleground: boolean): Tally {
  const next = { held: { ...tally.held }, bgs: tally.bgs, heldBgs: { ...tally.heldBgs } };
  if (was !== null) next.held[was] -= 1;
  if (now !== null) next.held[now] += 1;
  if (battleground && was !== null) next.heldBgs[was] -= 1;
  if (battleground && now !== null) next.heldBgs[now] += 1;
  return next;
}
