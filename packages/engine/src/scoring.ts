// Era-end region scoring (docs/design/map-and-points.md, "Scoring"). At the end of each era's last turn every region
// scores in the map's scoring order, with the ending era's battlegrounds. Each side scores its highest level there
// (present, ahead or holding every battleground) plus 1 for each battleground it controls, and the shared score track
// moves once per region, by the difference, but one era scoring moves it at most the scenario's maxMove (#1096). A
// side that reaches its end of the track wins at once; after the final era, the side the track leans towards wins.
// The amounts, the cap and the track's size are scenario data (MapScoring).
import type { Credit } from "./credit.ts";
import { isBattleground } from "./battlegrounds.ts";
import { controller } from "./influence.ts";
import { endGame } from "./gameEnd.ts";
import { otherSide } from "./types.ts";
import type { GameEvent, GameMap, GameState, PublicState, RegionAmounts, Side } from "./types.ts";

/** What each controlled battleground in a scoring region adds, beyond its level (owner: "yes, +1 each"). */
export const BATTLEGROUND_POINT = 1;

/** One region's points for each side. */
export type RegionPoints = Record<Side, number>;

/** The highest level a side reaches in a region: nothing, present, ahead or holding every battleground ("all"). */
export type RegionLevel = "none" | "present" | "ahead" | "all";

/** Each side's level in one region and the points it would score there now. */
export type RegionStanding = Record<Side, { level: RegionLevel; points: number }>;

/**
 * Each side's level in the region of `amounts` as the public state is now, with the current era's battlegrounds, and
 * the points that gives: the level's amount plus 1 for each battleground it controls. "Holds every battleground"
 * needs at least one; in a region with none, ahead is on countries only. A pure helper on public data, so the app
 * can show a region's standing before it scores (docs/architecture.md, Decision 6).
 */
export function regionStanding(pub: PublicState, amounts: RegionAmounts): RegionStanding {
  // Counted in one pass, as the AI's look-ahead scores the map thousands of times in a decision near an era's end.
  const held = { lio: 0, sae: 0 };
  const heldBgs = { lio: 0, sae: 0 };
  let bgs = 0;
  for (const country of pub.map?.countries ?? []) {
    if (country.region !== amounts.region) continue;
    const battleground = isBattleground(pub, country.id);
    const holder = controller(pub, country.id);
    if (battleground) bgs += 1;
    if (holder === null) continue;
    held[holder] += 1;
    if (battleground) heldBgs[holder] += 1;
  }
  const level = (side: Side): RegionLevel => {
    const rival = otherSide(side);
    if (bgs > 0 && heldBgs[side] === bgs) return "all";
    const moreBgs = bgs === 0 || heldBgs[side] > heldBgs[rival];
    if (held[side] > held[rival] && moreBgs) return "ahead";
    return held[side] > 0 ? "present" : "none";
  };
  const standing = (side: Side): { level: RegionLevel; points: number } => {
    const reached = level(side);
    return { level: reached, points: reached === "none" ? 0 : amounts[reached] + BATTLEGROUND_POINT * heldBgs[side] };
  };
  return { lio: standing("lio"), sae: standing("sae") };
}

/** What the region of `amounts` scores for each side as the public state is now: regionStanding's points. */
export function regionScore(pub: PublicState, amounts: RegionAmounts): RegionPoints {
  const { lio, sae } = regionStanding(pub, amounts);
  return { lio: lio.points, sae: sae.points };
}

/** The side whose end the track is at, or null. */
function atEnd(score: number, end: number): Side | null {
  if (score <= -end) return "lio";
  return score >= end ? "sae" : null;
}

/**
 * Whether the turn ending now is the last of its era: the game's last turn, or one before a waiting era enters. An
 * entry that extends the era in play (extendsEra) does not end it: the 2025–2027 scenario's future cards enter on
 * turns 10 and 11, and Era 3 still scores only at the end of turn 11 (docs/design/eras.md).
 */
export function eraEnds(state: GameState): boolean {
  const { turn, turns } = state.public;
  return turn >= turns || state.secret.eras.some((entry) => entry.turn === turn + 1 && entry.extendsEra !== true);
}

/**
 * Moves the score track by `delta` (towards SAE when positive), stopping at its ends, with a scoreChanged event when
 * it moves. Reaching a side's end wins the game for that side at once (reason "trackEnd"): nothing is left pending,
 * no program runs on, no simultaneous pick waits, and no modifier or trigger stays in force. Returns true when the game ended. Does nothing on a map without
 * scoring. `cause`: the side whose crisis made this move, kept on the final status (#1092), or the card whose event
 * did and who played it, kept on the event. Edits `state`, apply's working copy, in place.
 */
export function moveScore(
  state: GameState,
  delta: number,
  events: GameEvent[],
  cause: { crisis?: Side; card?: Credit } = {},
): boolean {
  const pub = state.public;
  const scoring = pub.map?.scoring;
  if (scoring === undefined || pub.score === undefined) return false;
  const { end } = scoring.track;
  const from = pub.score;
  const to = Math.max(-end, Math.min(end, from + delta));
  if (to === from) return false;
  pub.score = to;
  events.push({ kind: "scoreChanged", visibility: "public", from, to, ...cause.card });
  const winner = atEnd(to, end);
  if (winner === null) return false;
  endGame(state, winner, "trackEnd", events, cause.crisis);
  return true;
}

/**
 * Scores every region in order and moves the track, if the map has scoring and the turn ending now is its era's last.
 * A track end ends the game at once (moveScore) and the regions after it don't score. With the scenario's `maxMove`
 * (#1096), the scoring's net worth so far, regions then Quantum Computing, is held to `maxMove` steps either way: after
 * each move the track stands where the scoring began plus that capped worth, so a later move the other way pulls it
 * back from the cap. A scoring that ends with the cap holding the track back, and the game going on, says so with a
 * scoringCapped event. Edits `state`, apply's working copy, in place.
 */
export function scoreEra(state: GameState, events: GameEvent[]): void {
  const pub = state.public;
  const scoring = pub.map?.scoring;
  if (scoring === undefined || pub.score === undefined || !eraEnds(state)) return;
  const began = pub.score;
  const cap = scoring.maxMove ?? Infinity;
  let worth = 0;
  /** Adds `delta` to the scoring's worth and moves the track to where the capped worth puts it. */
  const score = (delta: number): boolean => {
    worth += delta;
    const to = began + Math.max(-cap, Math.min(cap, worth));
    return moveScore(state, to - (pub.score ?? to), events);
  };
  for (const amounts of scoring.regions) {
    const points = regionScore(pub, amounts);
    events.push({ kind: "regionScored", visibility: "public", region: amounts.region, ...points });
    if (score(points.sae - points.lio)) return;
  }
  if (score(quantumMove(state))) return;
  if (Math.abs(worth) > cap) events.push({ kind: "scoringCapped", visibility: "public", cap, worth });
}

/**
 * Quantum Computing's era score (docs/design/tech-race.md): after every region, a tech race marker at a side's end
 * of its track moves the score track 1 towards that side, which may end the game there. The move: -1, 0 or 1.
 */
function quantumMove(state: GameState): number {
  const pub = state.public;
  const end = pub.map?.techRace?.steps.length;
  if (pub.techRace === undefined || end === undefined || Math.abs(pub.techRace.marker) !== end) return 0;
  return Math.sign(pub.techRace.marker);
}

/**
 * The winner after the final era: the side the track leans towards. An even track goes to the side the tech race
 * marker favours (docs/design/tech-race.md); null when that is at parity too, or there is no track or tech race.
 */
export function leader(pub: PublicState): Side | null {
  if (pub.score === undefined) return null;
  const lean = pub.score === 0 ? (pub.techRace?.marker ?? 0) : pub.score;
  if (lean === 0) return null;
  return lean < 0 ? "lio" : "sae";
}

/** The score track a game with `map` starts with: `{ score }` when the map has scoring, otherwise nothing. */
export function scoreState(map: GameMap): { score?: number } {
  return map.scoring === undefined ? {} : { score: map.scoring.track.start };
}

const isWhole = (v: unknown, min: number): boolean => Number.isInteger(v) && (v as number) >= min;

/** Why the score track is unusable, or null: its end is a whole number of 1 or more, its start strictly inside. */
function trackError(track: unknown): string | null {
  if (typeof track !== "object" || track === null) return "The map's scoring needs a track { end, start }.";
  const { end, start } = track as Record<string, unknown>;
  if (!isWhole(end, 1)) return "The score track's end must be a whole number, 1 or more.";
  if (!Number.isInteger(start) || Math.abs(start as number) >= (end as number)) {
    return `The score track's start must be a whole number strictly between -${String(end)} and ${String(end)}.`;
  }
  return null;
}

/** Why one scoring region is unusable, or null: a known region not `seen` before, with whole amounts of 0 or more. */
function regionError(entry: unknown, known: ReadonlySet<string>, seen: ReadonlySet<unknown>): string | null {
  if (typeof entry !== "object" || entry === null) return "Each scoring region must be an object.";
  const { region, ...amounts } = entry as Record<string, unknown>;
  if (!known.has(region as string)) return `The map's scoring names unknown region ${String(region)}.`;
  if (seen.has(region)) return `The map's scoring names region ${String(region)} twice.`;
  const level = (["present", "ahead", "all"] as const).find((l) => !isWhole(amounts[l], 0));
  return level === undefined ? null : `Region ${String(region)}'s ${level} amount must be a whole number, 0 or more.`;
}

/**
 * Why the map's scoring is unusable, or null. A map without scoring is fine. Run after the map's shape and ids are
 * checked. Never throws on bad input.
 */
export function scoringError(map: GameMap): string | null {
  const scoring: unknown = map.scoring;
  if (scoring === undefined) return null;
  if (typeof scoring !== "object" || scoring === null) return "The map's scoring must be an object.";
  const { track, maxMove, regions } = scoring as Record<string, unknown>;
  const bad = trackError(track);
  if (bad !== null) return bad;
  if (maxMove !== undefined && !isWhole(maxMove, 1)) {
    return "The cap on one era scoring's move must be a whole number, 1 or more.";
  }
  if (!Array.isArray(regions)) return "The map's scoring regions must be a list.";
  const known = new Set(map.regions.map((r) => r.id));
  const seen = new Set<unknown>();
  for (const entry of regions as unknown[]) {
    const error = regionError(entry, known, seen);
    if (error !== null) return error;
    seen.add((entry as Record<string, unknown>).region);
  }
  const missing = map.regions.find((r) => !seen.has(r.id));
  return missing === undefined ? null : `The map's scoring does not name region ${missing.id}.`;
}
