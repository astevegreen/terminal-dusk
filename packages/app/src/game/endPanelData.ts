// What the opening-picks panel and the game-over panel read from a frame (#779). Pure functions of the frame's public
// part and its events: the UI works out nothing about the rules (Hard rule 2), it only picks the fields to show.
import type { CardId, GameEvent, PublicState, Side } from "@terminal-dusk/engine";
import { regionNamer } from "../displayText.ts";

export type OpeningPick = { card: CardId; by: Side };

/** The opening picks of the newest `openingRevealed` event seen: `turn` is the turn it came in, `seq` the frame's. */
export type OpeningMemory = { seq: number; turn: number; picks: OpeningPick[] | null };

export const NO_OPENING: OpeningMemory = { seq: -1, turn: -1, picks: null };

/**
 * What the opening panel knows, kept as frames arrive: the picks of the newest frame whose events hold an
 * `openingRevealed` (both cards in resolve order, with who picked each), however far the game has moved on by the next
 * frame. Frames without the event keep what was known. Events only (Decision 6): no pile is compared.
 */
export function rememberOpening(
  memory: OpeningMemory,
  frame: { seq: number; events: readonly GameEvent[]; decision: unknown; view: { public: PublicState } },
): OpeningMemory {
  if (frame.seq === memory.seq) return memory;
  const revealed = frame.events.findLast((event) => event.kind === "openingRevealed");
  if (revealed?.kind !== "openingRevealed") {
    // The first later frame that asks this viewer something ends the panel: it would cover what that decision taps.
    return { ...memory, seq: frame.seq, picks: frame.decision == null ? memory.picks : null };
  }
  return { seq: frame.seq, turn: frame.view.public.turn, picks: revealed.picks.map((p) => ({ ...p })) };
}

/** The picks to show on `pub`'s turn: those the memory holds if they were revealed this turn and the game is on. */
export function openingPicks(memory: OpeningMemory, pub: PublicState): OpeningPick[] | null {
  return pub.status.kind === "active" && memory.turn === pub.turn ? memory.picks : null;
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
