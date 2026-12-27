// What the move player (MovePlayer.tsx, #885) shares with the rest of the screen. The beat playing now goes to the thin
// banner and the map; the scoring walk tells it when its walk is open; and the game page around the screen learns which
// step the screen shows while a move plays, for what it draws beside the game (the tutorial coach waits for the move).
// Decision (architect) on #885: the page's report is a second report-up context on the page theme's pattern
// (pageTheme.ts).
import type { CardId, CountryId, GameEvent, RegionId, Side } from "@terminal-dusk/engine";
import { createContext, useContext, useLayoutEffect } from "react";
import type { LogLine } from "../../eventPresentation.ts";
import type { CardShown } from "./cardBeat.ts";
import type { ContingencyBeat } from "./contingencyDraw.ts";
import type { CountryFx, Overlay } from "./countryBeat.ts";

/** A hand shown to the viewer, held open until it closes (#886): whose hand, its cards in hand order, and Close, which
 *  lets the move go on. */
export type Reveal = { key: string; side: Side; cards: readonly CardId[]; close: () => void };

/** The beat playing now: its event's own log line, the event (the map highlights what it touches), the region the map
 *  moves to (null for the viewer's own events, #915), and Skip; `reveal` is the hand panel this beat holds open, and `seenHand` is true while the viewer's own
 *  hand is being shown to the rival (the hand strip glows). Null while no move plays. */
export type MoveBeatValue = {
  line: LogLine;
  events: readonly GameEvent[];
  region: RegionId | null;
  /** The beat is of the viewer's own move. */
  own: boolean;
  /** The influence the move has changed so far, to add to the held frame's numbers (#887). */
  overlay: Overlay;
  /** What the map draws on the beat's country, when it is an influence event. */
  fx: CountryFx | null;
  /** The banner's count of points while they are spent ("SAE: 3 points, 1 left"), or null. */
  points: string | null;
  skip: () => void;
  /** Goes on to the next beat: for a beat that waits for a tap instead of the clock (the Escalation crisis banner). */
  next: () => void;
  reveal: Reveal | null;
  seenHand: boolean;
  /** The Contingency decks on this beat (#888): their cards left, the draw turning over, a reshuffle. `id` is one number
   *  for each beat played, and `ms` how long the beat lasts, for the draw's flight. */
  contingency: (ContingencyBeat & { id: number; ms: number }) | null;
  /** The card played on this beat, shown large in the middle and folding into the card in play's tab (#891), or null.
   *  `id` is the beat's number and `ms` how long the beat lasts, for the fold. */
  card: (CardShown & { id: number; ms: number }) | null;
};

/** The events of the move so far, whose countries stay outlined when it ends (#887); null where no move player
 *  wraps the screen, and the map then outlines the frame's own events. */
export const MoveTrail = createContext<readonly GameEvent[] | null>(null);

export const MoveBeat = createContext<MoveBeatValue | null>(null);

/** The recap of the rival's move (#892): its lines, `close`, which tapping it does, and `replay`, which shows the move
 *  again, or null when that cannot be done (Instant, a move whose start was not seen, or the player has acted since).
 *  Null context: no recap. */
export type MoveSummaryValue = { lines: readonly string[]; close: () => void; replay: (() => void) | null };
export const MoveSummary = createContext<MoveSummaryValue | null>(null);

/** The log line whose countries the map outlines (#892): tapping a line sets it, tapping it again clears it. Null where
 *  no move player wraps the screen: the log then has no such buttons. */
export type LogOutlineValue = {
  /** The line that is outlined now, by its place in the log. */
  line: number | null;
  toggle: (line: number, countries: readonly CountryId[]) => void;
};
export const LogOutline = createContext<LogOutlineValue | null>(null);

/** The countries the log outlines on the map, or null. Read by the map (ZoomableMap). */
export const OutlinedCountries = createContext<readonly CountryId[] | null>(null);

/** ScoringHold tells the move player the step its open walk stands for (the one before the scoring frame), or null once
 *  it closes; the frames after the scoring wait until it closes. */
export const WalkReport = createContext<((showing: number | null) => void) | null>(null);

/** The game page's setter for the step the screen shows while a move plays (null when none plays). It never changes,
 *  so a report redraws the page and nothing else. */
export const MovePlaying = createContext<((seq: number | null) => void) | null>(null);

/** The step the screen shows while a move plays, or null: read by what the page draws beside the game. */
export const MoveShowing = createContext<number | null>(null);

/**
 * Tells the page the step the screen shows while a move plays. A layout effect, so the page is drawn again before
 * anything reaches the screen; when the screen goes, the page hears that nothing plays.
 */
export function useReportShowing(seq: number | null): void {
  const report = useContext(MovePlaying);
  useLayoutEffect(() => {
    report?.(seq);
  }, [report, seq]);
  useLayoutEffect(() => () => report?.(null), [report]);
}
