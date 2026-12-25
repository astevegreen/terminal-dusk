// Era-end region scoring's types (docs/design/map-and-points.md, "Scoring"): the map's scoring data and the score
// track's events. types.ts re-exports them, so index.ts exports the same names.
import type { RegionId } from "./mapTypes.ts";
import type { CardId, Side } from "./types.ts";

/**
 * What one region is worth to a side at an era's end, by its highest level: `present` (it controls a country there),
 * `ahead` (more countries and more battlegrounds than the rival) or `all` (it controls every battleground). Whole
 * numbers, 0 or more: scenario data.
 */
export type RegionAmounts = { region: RegionId; present: number; ahead: number; all: number };

/**
 * A map's scoring. `track.end` is each side's end of the shared score track: LIO wins at -end, SAE at +end. The track
 * starts at `track.start`, a whole number strictly between them. `regions` names every region of the map once, in the
 * order they score. `maxMove`, when given, is the most one era scoring moves the track, either way, from where it
 * stood when that scoring began (#1096); without it there is no cap.
 */
export type MapScoring = { track: { end: number; start: number }; maxMove?: number; regions: RegionAmounts[] };

/** `region` scored at an era's end: `lio` and `sae` are each side's points. One event per region that scores. */
export type RegionScored = { kind: "regionScored"; visibility: "public"; region: RegionId; lio: number; sae: number };
/** A card's event moves the score track `by` steps towards `towards` (#1106; moveScoreStep.ts). */
export type MoveScoreStep = { op: "moveScore"; towards: Side; by: 1 | 2 };
/**
 * The score track moved from `from` to `to`: one event for each change of value. Only a move that a card's event makes
 * itself (moveScore) has `source`, the card, and `by`, the side that picked or played it; an era's event
 * (eraEvents.ts), which nobody plays, has only `source`.
 */
export type ScoreChanged = {
  kind: "scoreChanged";
  visibility: "public";
  from: number;
  to: number;
  source?: CardId;
  by?: Side;
};
/**
 * An era scoring ended with the cap holding the track back (#1096): it was worth `worth` steps (towards SAE when
 * positive), regions and Quantum Computing, and the track moved only `cap`. After the scoring's last scoreChanged;
 * none when the scoring ended the game.
 */
export type ScoringCapped = { kind: "scoringCapped"; visibility: "public"; cap: number; worth: number };
/** Every score event: all are public. */
export type ScoreEvent = RegionScored | ScoreChanged | ScoringCapped;
