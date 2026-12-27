// Credibility (docs/design/map-and-points.md, "Escalation": Credibility; owner, 22 Oct and 11 Dec 2026, #1068). Each
// turn each side must spend a minimum of points on interventions. The minimum is looked up by Escalation band from the
// map's data at the highest Escalation the turn reached and counted at the end of the turn, before Escalation falls
// (turn.ts). Only interventions count: an event play, placing, realigning and a tech race attempt add nothing. A side
// that falls short has a credibility gap, and the shared score track moves towards its rival by the data's amount;
// with both sides short it moves by the difference, as a region's score does. A side is excused for the turn when it
// had no legal intervention target at any of its answers, or when the game played for it after the opening (owner,
// 12 Dec 2026, #1105; #1140; credibilityTurn.ts keeps the record). An answer the tutorial's coach steered away from
// intervening counts as one with no target. Every number is scenario data; a map without
// `credibility` has no Credibility.
import { ESCALATION_MAX, ESCALATION_MIN, ESCALATION_START } from "./escalation.ts";
import { moveScore } from "./scoring.ts";
import { SIDES } from "./types.ts";
import type {
  CredibilityState,
  CredibilityTurn,
  GameEvent,
  GameMap,
  GameState,
  MapCredibility,
  Side,
} from "./types.ts";

/** A turn's record as it starts, at Escalation `level`: nobody has answered, had a target or been excused yet. */
export const freshTurn = (level: number): CredibilityTurn => ({
  highest: level,
  answered: [],
  target: [],
  excused: [],
});

/** The public state a map starts with: each side's count at 0 and a fresh turn, only when the map has Credibility. */
export function credibilityState(map: GameMap): { credibility?: CredibilityState; credibilityTurn?: CredibilityTurn } {
  return map.credibility === undefined
    ? {}
    : { credibility: { lio: 0, sae: 0 }, credibilityTurn: freshTurn(ESCALATION_START) };
}

/** A fresh copy of checked Credibility data. */
export const copyCredibility = ({ bands, gap }: MapCredibility): MapCredibility => ({
  bands: bands.map(({ from, required }) => ({ from, required })),
  gap,
});

/** The intervention points each side must spend in a turn ending at Escalation `level`: its band's requirement. */
export function credibilityRequired(credibility: MapCredibility, level: number): number {
  let required = 0;
  for (const band of credibility.bands) if (band.from <= level) required = band.required;
  return required;
}

/** Adds an intervention's `points` to `side`'s count this turn, in a game with Credibility. Edits `state` in place. */
export function countIntervention(state: GameState, side: Side, points: number): void {
  const count = state.public.credibility;
  if (count !== undefined) count[side] += points;
}

/**
 * Why `side` owes nothing this turn whatever it spent (#1140), or null: the game played for it after the opening
 * (`standIn`), or it answered this turn with no legal intervention target at any of its answers (`noTarget`). A game
 * saved without the record (`turn` undefined) excuses nobody.
 */
function excuse(turn: CredibilityTurn | undefined, side: Side): "standIn" | "noTarget" | null {
  if (turn === undefined) return null;
  if (turn.excused.includes(side)) return "standIn";
  return turn.answered.includes(side) && !turn.target.includes(side) ? "noTarget" : null;
}

/**
 * The end-of-turn count: the requirement is the band's at the highest Escalation the turn reached (Escalation now,
 * if higher or in a game saved without the record). Each side short of it and excused has a credibilityExcused event,
 * then each side short of it and not excused a credibilityGap event (LIO's first each time), so the gaps come
 * straight before the track's move by their net; then both counts go back to 0. Returns true when the move ended the
 * game. Edits `state` in place. Does nothing in a game without Credibility. turn.ts starts the next
 * turn's record (startCredibilityTurn) once Escalation has fallen.
 */
export function countCredibility(state: GameState, events: GameEvent[]): boolean {
  const pub = state.public;
  const credibility = pub.map?.credibility;
  const count = pub.credibility;
  if (credibility === undefined || count === undefined || pub.escalation === undefined) return false;
  const turn = pub.credibilityTurn;
  const required = credibilityRequired(credibility, Math.max(turn?.highest ?? 0, pub.escalation));
  const short = SIDES.filter((side) => count[side] < required);
  for (const side of short) {
    const reason = excuse(turn, side);
    if (reason !== null) {
      events.push({ kind: "credibilityExcused", visibility: "public", side, reason, spent: count[side], required });
    }
  }
  let delta = 0;
  for (const side of short) {
    if (excuse(turn, side) !== null) continue;
    events.push({ kind: "credibilityGap", visibility: "public", side, spent: count[side], required });
    // A gap moves the track towards the rival: towards SAE (+) for LIO's gap.
    delta += side === "lio" ? credibility.gap : -credibility.gap;
  }
  pub.credibility = { lio: 0, sae: 0 };
  return delta !== 0 && moveScore(state, delta, events);
}

/** A new turn's record at Escalation as it now stands, in a game with Credibility. Edits `state` in place. */
export function startCredibilityTurn(state: GameState): void {
  const pub = state.public;
  if (pub.credibility !== undefined && pub.escalation !== undefined) pub.credibilityTurn = freshTurn(pub.escalation);
}

const isWhole = (v: unknown, min: number): v is number => Number.isInteger(v) && (v as number) >= min;

/** Why one band is unusable after `before`, or null. */
function bandError(band: unknown, at: number, before: { from: number; required: number } | null): string | null {
  if (typeof band !== "object" || band === null) return `Credibility band ${at + 1} must be an object.`;
  const { from, required } = band as Record<string, unknown>;
  if (!isWhole(from, ESCALATION_MIN) || from > ESCALATION_MAX) {
    return `Credibility band ${at + 1} must start at an Escalation level, ${ESCALATION_MIN} to ${ESCALATION_MAX}.`;
  }
  if (!isWhole(required, 0)) return `Credibility band ${at + 1}'s requirement must be a whole number, 0 or more.`;
  if (before === null) return from === ESCALATION_MIN ? null : "The first Credibility band must start at 0.";
  if (from <= before.from) return `Credibility band ${at + 1} must start above the band before it.`;
  return required <= before.required
    ? null
    : `Credibility band ${at + 1} must not require more than the band before it.`;
}

/**
 * Why the map's Credibility is unusable, or null. A map without it is fine. It needs a score track to move, at least
 * one band (bandError), and a whole `gap`, 1 or more.
 */
export function credibilityError(map: GameMap): string | null {
  const credibility: unknown = map.credibility;
  if (credibility === undefined) return null;
  if (typeof credibility !== "object" || credibility === null) return "The map's Credibility must be an object.";
  if (map.scoring === undefined) return "Credibility needs the map's score track: the map has no scoring.";
  const { bands, gap } = credibility as Record<string, unknown>;
  if (!Array.isArray(bands) || bands.length === 0) return "Credibility needs a list of at least one band.";
  let before: { from: number; required: number } | null = null;
  for (const [at, band] of (bands as unknown[]).entries()) {
    const error = bandError(band, at, before);
    if (error !== null) return error;
    before = band as { from: number; required: number };
  }
  return isWhole(gap, 1) ? null : "Credibility's gap must be a whole number, 1 or more.";
}
