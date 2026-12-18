// The Medium tier's board evaluation: how good the map is for a side, in era-end region scoring terms
// (docs/design/map-and-points.md, "Scoring"). Reads only the public state, so it works on a view or a guessed state.
import { closedRegions, standings } from "@terminal-dusk/engine";
import type { Country, EraId, InfluenceEntry, PublicState, RegionAmounts, RegionId, Side } from "@terminal-dusk/engine";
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
  if (closed.includes(region)) return 1 + weights.closed;
  const next = pub.map?.closingOrder[closed.length];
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
/** An era's battlegrounds on one map, and those of the eras after it. */
type EraLists = { now: ReadonlySet<string>; later: ReadonlySet<string> };

/**
 * Each map's battleground sets by era, kept while the map is in use: the AI scores thousands of boards of one map per
 * decision, and every one of them shares the map object (engine copyState). Nothing writes a map, so a set never goes stale.
 */
const eraLists = new WeakMap<GameMap, Map<EraId | undefined, EraLists>>();

function eraListsOf(map: GameMap, era: EraId | undefined): EraLists {
  const known = eraLists.get(map) ?? new Map<EraId | undefined, EraLists>();
  const kept = known.get(era);
  if (kept !== undefined) return kept;
  // The lists run in era order, so the ones after the current era's are the later eras'; past eras' no longer count.
  const at = map.battlegrounds.findIndex((l) => l.era === era);
  const made = {
    now: new Set(map.battlegrounds[at]?.countries),
    later: new Set(map.battlegrounds.slice(at + 1).flatMap((l) => l.countries)),
  };
  known.set(era, made);
  eraLists.set(map, known);
  return made;
}

/**
 * How good the board is for `side`: its lead over the rival in region scoring points as the map stands now (past the
 * era scoring's cap, only at the later weight: capShare), plus
 * its lead in the progress towards controlling countries, a battleground counting more, plus the tech race
 * (techValue). 0 on a map with no scoring.
 */
export function boardValue(pub: PublicState, side: Side, weights: MediumWeights): number {
  const map = pub.map;
  const scoring = map?.scoring;
  if (map === undefined || scoring === undefined) return 0;
  const rival = otherSide(side);
  const { now, later } = eraListsOf(map, pub.era);
  const factors = new Map(map.regions.map((r) => [r.id, regionFactor(pub, r.id, weights)]));
  const board = standings(pub);
  const tallies = new Map<RegionId, Tally>();
  for (const { def, held } of board) {
    const tally = tallies.get(def.region) ?? emptyTally();
    tallies.set(def.region, tally);
    count(tally, held, now.has(def.id));
  }
  let net = 0;
  let weighted = 0;
  for (const amounts of scoring.regions) {
    const tally = tallies.get(amounts.region) ?? emptyTally();
    const lead = tallyPoints(amounts, tally, side) - tallyPoints(amounts, tally, rival);
    net += lead;
    weighted += (factors.get(amounts.region) ?? 1) * lead;
  }
  let value = weights.region * weighted * capShare(net, scoring.maxMove, weights.later);
  for (const { def: country, entry } of board) {
    // Where neither side has influence neither leads, so the country adds nothing.
    if (entry === undefined || (entry.lio === 0 && entry.sae === 0)) continue;
    let bg = 0;
    if (now.has(country.id)) bg = 1;
    else if (later.has(country.id)) bg = weights.later;
    const lead = progressOf(entry, country, side) - progressOf(entry, country, rival);
    value += weights.progress * (1 + weights.battleground * bg) * (factors.get(country.region) ?? 1) * lead;
  }
  return value + techValue(pub, side, weights);
}
