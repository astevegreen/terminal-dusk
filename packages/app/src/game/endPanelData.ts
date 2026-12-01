// What the opening-picks panel and the game-over panel read from a frame (#779). Pure functions of the frame's public
// part and its events: the UI works out nothing about the rules (Hard rule 2), it only picks the fields to show.
import type { CardId, GameEvent, PublicState, Side } from "@terminal-dusk/engine";
import { regionNamer } from "../displayText.ts";

export type OpeningPick = { card: CardId; by: Side };

/**
 * The two opening picks once revealed, in the order they resolve, as the frame's `inPlay` and `inPlayBy` give them
 * (they are both there only from the reveal: before it `inPlay` is empty and the picks are secret). Null at any other
 * time: a card played in the turn has one card in play, so two cards by two different sides are the opening cards.
 */
export function openingPicks(pub: PublicState): OpeningPick[] | null {
  if (pub.status.kind !== "active" || pub.inPlay.length !== 2) return null;
  const [first, second] = pub.inPlay;
  const [by1, by2] = pub.inPlayBy;
  if (first === undefined || second === undefined || !by1 || !by2 || by1 === by2) return null;
  return [
    { card: first, by: by1 },
    { card: second, by: by2 },
  ];
}

export type ScoreRow = { region: string; lio: number; sae: number };

/** The rows of the era's scoring by region: each `regionScored` event of these events, in the order they came. */
export function scoreRows(events: readonly GameEvent[], pub: PublicState): ScoreRow[] {
  const name = regionNamer(pub);
  const rows: ScoreRow[] = [];
  for (const event of events) {
    if (event.kind === "regionScored") rows.push({ region: name(event.region), lio: event.lio, sae: event.sae });
  }
  return rows;
}

/**
 * What the panel knows of the last era's scoring, kept as frames arrive: `rows` from the newest frame that had
 * `regionScored` events; `seen` is true when the panel saw the game from its first turn, so that no rows means no era
 * was scored. A game opened already over (a watch link, a reload) has no rows and seen false: the panel says nothing
 * about scoring then.
 */
export type ScoringMemory = { seq: number; seen: boolean; rows: ScoreRow[] };

export const NO_MEMORY: ScoringMemory = { seq: -1, seen: false, rows: [] };

export function remember(
  memory: ScoringMemory,
  frame: { seq: number; events: readonly GameEvent[]; view: { public: PublicState } },
): ScoringMemory {
  if (frame.seq === memory.seq) return memory;
  const pub = frame.view.public;
  const rows = scoreRows(frame.events, pub);
  const first = memory.seq === -1;
  return {
    seq: frame.seq,
    seen: first ? pub.status.kind === "active" && pub.turn === 1 : memory.seen,
    rows: rows.length > 0 ? rows : memory.rows,
  };
}
