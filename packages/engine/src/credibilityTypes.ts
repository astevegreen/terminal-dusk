// Credibility's types (docs/design/map-and-points.md, "Escalation": Credibility). types.ts re-exports them, so index.ts
// exports the same names.
import type { Side } from "./types.ts";

/** From Escalation level `from` upwards (until the next band), each side must spend `required` intervention points a turn. */
export type CredibilityBand = { from: number; required: number };

/**
 * A map's Credibility (scenario data; owner, 11 Dec 2026: the shape is decided, the numbers are not). `bands`, in
 * ascending order of `from`, the first from 0, each requirement no higher than the one before (the requirement is
 * highest when Escalation is low and falls as it rises). `gap`: how far a side's credibility gap moves the score track
 * towards its rival. All whole numbers. A map without it has no Credibility.
 */
export type MapCredibility = { bands: CredibilityBand[]; gap: number };

/** Each side's points spent on interventions this turn; present exactly when `map.credibility` is. */
export type CredibilityState = Record<Side, number>;

/**
 * What this turn's count needs besides the points (#1140; owner, 12 Dec 2026, #1105), public, present exactly when
 * `map.credibility` is (absent in a game saved before it, which is then counted as before). `highest`: the highest
 * Escalation the turn has reached. `answered`: the sides that have answered a decision this turn. `target`: the sides
 * that had a legal intervention target at one of their answers, one the tutorial's coach did not rule out. `excused`: the sides the game played for after the
 * opening (a stand-in). Each side list in SIDES order.
 */
export type CredibilityTurn = { highest: number; answered: Side[]; target: Side[]; excused: Side[] };

/** At the end of a turn `side` had spent `spent` intervention points, short of the `required` the band asked. */
export type CredibilityGap = {
  kind: "credibilityGap";
  visibility: "public";
  side: Side;
  spent: number;
  required: number;
};

/**
 * At the end of a turn `side` had spent `spent` intervention points, short of the `required` the band asked, and owed
 * nothing (#1140): `noTarget`, it had no legal intervention target, or none the tutorial's coach left it, at any of its answers; `standIn`, the game played
 * for it after the opening.
 */
export type CredibilityExcused = {
  kind: "credibilityExcused";
  visibility: "public";
  side: Side;
  reason: "noTarget" | "standIn";
  spent: number;
  required: number;
};
