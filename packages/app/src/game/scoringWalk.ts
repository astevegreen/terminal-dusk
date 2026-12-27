// An era's scoring as the scoring card and the total panel read it (#777; docs/design/screen-layout.md, Scoring card).
// The frame's events say what scored: one `regionScored` per region in scoring order, each followed by the
// `scoreChanged` that moved the track. This file only sorts them for the screen and reads each region's standing
// (levels, countries, battlegrounds, closed) from the frame's public part with the engine's pure helpers (Decision 6):
// the points and the track's moves are the events' own, never worked out here.
import { controller } from "@terminal-dusk/engine";
import type { EraId, GameEvent, PublicState, RegionId, RegionLevel, ScoreChanged, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { LogLine } from "../eventPresentation.ts";
import { overlayOf, withInfluence } from "./movePlayer/countryBeat.ts";
import { closedRegions, isBattleground, regionStanding } from "@terminal-dusk/host/first-deck";

/** One region as the events scored it, and the track's move that followed it, if there was one. */
export type ScoredRegion = { region: RegionId; lio: number; sae: number; move: { from: number; to: number } | null };

/** A frame's scoring: its regions in order, and how the track moved over the whole of it (a tech race bonus too). */
export type ScoringBatch = { regions: readonly ScoredRegion[]; track: { from: number; to: number } | null };

/**
 * What the walk keeps of one scoring: its events, sorted, and the public part of the frame they came in, with the era
 * and turn put back to the ones that scored (the engine has already moved on to the next era's first turn).
 */
export type ScoringEntry = {
  batch: ScoringBatch;
  pub: PublicState;
  /** The frame the scoring came in, as sent. */
  frame: Frame;
  /** What the screen shows during the walk: that frame with `pub` for its public part, but no decision in it and
   *  nothing pending (so `shown.view.public` is not `pub` itself). */
  shown: Frame;
  /** The log the screen had with that frame, and the era it showed before it: the era that scored. */
  log: readonly LogLine[];
  era: EraId | null;
  /** The step the screen showed before the scoring frame: the walk stands for it, so the page beside the game keeps
   *  that step's words (the tutorial coach) until Continue. */
  before: number;
};

/**
 * The scoring in a frame's events, or null when no region scored. A region's own move is the `scoreChanged` that
 * follows it, when the region moved the track: its sides' points differ, and with the era's `cap` (the map's
 * `scoring.maxMove`) the running worth held to the cap changed, as the engine moves it (scoring.ts). Otherwise a
 * `scoreChanged` after it belongs to the tech race bonus that ends the era's scoring.
 */
export function scoringBatch(events: readonly GameEvent[], cap = Infinity): ScoringBatch | null {
  const regions: ScoredRegion[] = [];
  const moves: ScoreChanged[] = [];
  const held = (worth: number): number => Math.max(-cap, Math.min(cap, worth));
  let worth = 0;
  /** Whether the last region moved the track, so the next `scoreChanged` is its own. */
  let owesMove = false;
  for (const event of events) {
    if (event.kind === "regionScored") {
      regions.push({ region: event.region, lio: event.lio, sae: event.sae, move: null });
      const before = worth;
      worth += event.sae - event.lio;
      owesMove = held(worth) !== held(before);
    } else if (event.kind === "scoreChanged" && event.source === undefined && regions.length > 0) {
      // A move before the first region is not the scoring's: a Credibility gap at the same turn's end. Nor is one that
      // names its card: the next turn's, in a frame that holds both.
      moves.push(event);
      const last = regions.at(-1);
      if (last !== undefined && owesMove) last.move = { from: event.from, to: event.to };
      owesMove = false;
    }
  }
  if (regions.length === 0) return null;
  const first = moves[0];
  const end = moves.at(-1);
  return { regions, track: first === undefined || end === undefined ? null : { from: first.from, to: end.to } };
}

/**
 * `pub` as it stood before the event that started the next era, whose changes came in the scoring's own frame (#1106):
 * its influence, Escalation and score are put back from the event's events, so the walk shows the era being scored and
 * the changes show with the event. `pub` itself when no event started.
 */
export function beforeEvent(pub: PublicState, events: readonly GameEvent[]): PublicState {
  const start = events.findIndex((event) => event.kind === "eraEventStarted");
  if (start < 0) return pub;
  const since = events.slice(start);
  const back = new Map(
    [...overlayOf(since, since.length - 1)].map(([country, by]) => [country, { lio: -by.lio, sae: -by.sae }]),
  );
  let { escalation, score } = pub;
  // Backwards, so the first change's "from" is the one left.
  for (const event of since.toReversed()) {
    if (event.kind === "escalationChanged") escalation = event.from;
    if (event.kind === "scoreChanged" && event.source !== undefined) score = event.from;
  }
  return {
    ...withInfluence(pub, back),
    ...(escalation === undefined ? {} : { escalation }),
    ...(score === undefined ? {} : { score }),
  };
}

/**
 * Where the track stands once region number `at` has scored: after the last move among the regions up to it, or where
 * the whole scoring began when none of them moved it (`final` when the scoring never moved it at all).
 */
export function placeAt(batch: ScoringBatch, at: number, final: number): number {
  const moves = batch.regions.slice(0, at + 1).flatMap((r) => (r.move === null ? [] : [r.move]));
  return moves.at(-1)?.to ?? batch.track?.from ?? final;
}

/** One side's standing in a region: its level, and how many countries and battlegrounds it controls there. */
export type SideFacts = { level: RegionLevel; countries: number; battlegrounds: number };

export type RegionFacts = {
  name: string;
  closed: boolean;
  /** What each level is worth here, from the map's scoring data; none when the map lacks the region. */
  worth: { present: number; ahead: number; all: number } | undefined;
  countries: number;
  battlegrounds: number;
  sides: Record<Side, SideFacts>;
};

/** `region` as the public part `pub` shows it. */
export function regionFacts(pub: PublicState, region: RegionId): RegionFacts {
  const countries = (pub.map?.countries ?? []).filter((c) => c.region === region);
  const grounds = countries.filter((c) => isBattleground(pub, c.id));
  const amounts = pub.map?.scoring?.regions.find((r) => r.region === region);
  const standing = amounts === undefined ? undefined : regionStanding(pub, amounts);
  const held = (side: Side, list: typeof countries): number =>
    list.filter((c) => controller(pub, c.id) === side).length;
  const side = (s: Side): SideFacts => ({
    level: standing?.[s].level ?? "none",
    countries: held(s, countries),
    battlegrounds: held(s, grounds),
  });
  return {
    name: pub.map?.regions.find((r) => r.id === region)?.name ?? region,
    closed: closedRegions(pub).includes(region),
    worth: amounts === undefined ? undefined : { present: amounts.present, ahead: amounts.ahead, all: amounts.all },
    countries: countries.length,
    battlegrounds: grounds.length,
    sides: { lio: side("lio"), sae: side("sae") },
  };
}

/** Each level in words, as the region header says it. */
export const LEVEL_WORDS: Record<RegionLevel, string> = {
  none: "controls no country",
  present: "present",
  ahead: "ahead",
  all: "holds every battleground",
};

/**
 * Quantum Computing's push on the scoring's net worth (the engine's `quantumMove`, scoring.ts, which is not exported):
 * 1 towards the side whose tech race marker sits at its end of the track, else 0. It is read from the frame's public
 * part because a push the cap swallows leaves no `scoreChanged` event to count.
 */
function quantumPush(pub: PublicState): number {
  const end = pub.map?.techRace?.steps.length;
  if (pub.techRace === undefined || end === undefined || Math.abs(pub.techRace.marker) !== end) return 0;
  return Math.sign(pub.techRace.marker);
}

/**
 * The era's cap on how far one scoring moves the track, when it holds the track back once region number `at` has
 * scored (the whole scoring, Quantum Computing's push included, when `at` is left out). The engine (scoring.ts) keeps
 * the net worth of everything scored so far and puts the track at that worth held to the cap, so the cap holds only
 * while the running net is itself past it: a later region for the other side can bring the net back inside the cap.
 * The events carry the points, so this only adds them up (#1156, B4). Null when the map has no cap or it did not hold.
 */
export function cappedAt(batch: ScoringBatch, pub: PublicState, at?: number): number | null {
  const cap = pub.map?.scoring?.maxMove;
  if (cap === undefined) return null;
  let worth = 0;
  for (const region of batch.regions.slice(0, (at ?? batch.regions.length - 1) + 1)) worth += region.sae - region.lio;
  if (at === undefined) worth += quantumPush(pub);
  return Math.abs(worth) > cap ? cap : null;
}

/** The short form, for the region card, which has no room for a line of its own. */
export const cappedShort = (cap: number): string => `Capped at ${cap}.`;

/** The line that says the cap held the track back. */
export const cappedText = (cap: number): string =>
  `Capped: the score track moves at most ${cap} steps in one era's scoring.`;
