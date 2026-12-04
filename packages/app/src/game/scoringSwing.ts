// What the score track shows while an era's scoring walks (#889): the walk is on one region, so the track stands where the
// scoring had it after that region, and the region's own swing shows beside the marker. ScoringHold (ScoringWalk.tsx)
// provides it for the region on the card; it is null when no walk is open. Every number is an event's (scoringWalk.ts).
import { createContext } from "react";

export type Swing = {
  /** Where the track stands after the region on the card. */
  place: number;
  /** The region's own move of the track, or null when the region did not move it. */
  move: { from: number; to: number } | null;
  /** The region's place in the walk: it tells each region's slide from the one before's. */
  step: number;
};

export const ScoringSwing = createContext<Swing | null>(null);

/** "+2 LIO": a move of the score track from `from` to `to`, as the side it favours (LIO's end is at the left). */
export const swingText = (move: { from: number; to: number }): string =>
  `+${Math.abs(move.to - move.from)} ${move.to < move.from ? "LIO" : "SAE"}`;
