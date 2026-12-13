// The Medium tier's board evaluation: how good the map is for a side, in era-end region scoring terms
// (docs/design/map-and-points.md, "Scoring"). Reads only the public state, so it works on a view or a guessed state.
import { closedRegions, controller } from "@terminal-dusk/engine";
import type { Country, InfluenceEntry, PublicState, RegionAmounts, RegionId, Side } from "@terminal-dusk/engine";
import type { MediumWeights } from "./types.ts";

export const otherSide = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** What each controlled battleground adds to its region's score (the engine's BATTLEGROUND_POINT). */
const BATTLEGROUND_POINT = 1;

type Held = Map<string, Side | null>;

/** Each side's points in one region, the same levels as the engine's era-end scoring. */
export function regionPoints(
  amounts: RegionAmounts,
  countries: Country[],
  held: Held,
  bgs: Set<string>,
): Record<Side, number> {
  const ids = countries.filter((c) => c.region === amounts.region).map((c) => c.id);
  const regionBgs = ids.filter((id) => bgs.has(id));
  const count = (side: Side, list: string[]): number => list.filter((id) => held.get(id) === side).length;
  const points = (side: Side): number => {
    const mine = count(side, ids);
    const mineBgs = count(side, regionBgs);
    const rival = otherSide(side);
    const bonus = BATTLEGROUND_POINT * mineBgs;
    if (regionBgs.length > 0 && mineBgs === regionBgs.length) return amounts.all + bonus;
    const moreBgs = regionBgs.length === 0 || mineBgs > count(rival, regionBgs);
    if (mine > count(rival, ids) && moreBgs) return amounts.ahead + bonus;
    return mine > 0 ? amounts.present + bonus : 0;
  };
  return { lio: points("lio"), sae: points("sae") };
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
  const lean = side === "lio" ? -race.marker : race.marker;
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
  const held: Held = new Map(map.countries.map((c) => [c.id, controller(pub, c.id)]));
  const now = new Set(map.battlegrounds.find((l) => l.era === pub.era)?.countries ?? []);
  // The lists run in era order, so the ones after the current era's are the later eras'; past eras' no longer count.
  const nowAt = map.battlegrounds.findIndex((l) => l.era === pub.era);
  const later = new Set(map.battlegrounds.slice(nowAt + 1).flatMap((l) => l.countries));
  const factors = new Map(map.regions.map((r) => [r.id, regionFactor(pub, r.id, weights)]));
  // Each country's first influence entry, as controlProgress's search finds it, found once (#1055).
  const entries = new Map<string, InfluenceEntry>();
  for (const e of pub.influence ?? []) if (!entries.has(e.country)) entries.set(e.country, e);
  let net = 0;
  let weighted = 0;
  for (const amounts of scoring.regions) {
    const pts = regionPoints(amounts, map.countries, held, now);
    net += pts[side] - pts[rival];
    weighted += (factors.get(amounts.region) ?? 1) * (pts[side] - pts[rival]);
  }
  let value = weights.region * weighted * capShare(net, scoring.maxMove, weights.later);
  for (const country of map.countries) {
    let bg = 0;
    if (now.has(country.id)) bg = 1;
    else if (later.has(country.id)) bg = weights.later;
    const entry = entries.get(country.id);
    const lead = progressOf(entry, country, side) - progressOf(entry, country, rival);
    value += weights.progress * (1 + weights.battleground * bg) * (factors.get(country.region) ?? 1) * lead;
  }
  return value + techValue(pub, side, weights);
}
