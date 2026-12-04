// The coach waits for a move to finish (#885): while the game's screen plays a move, it still shows an earlier step,
// so the coach shows the coaching it had at that step, and takes the newest once the move has ended. The tutorial match
// moves its coaching on as each frame arrives (tutorialMatch.ts), before any screen sees the frame, so the coaching is
// remembered by the step it came with, and the game page says which step the screen shows (movePlayer/movePlaying.ts).
import { useContext, useRef } from "react";
import { MoveShowing } from "../game/movePlayer/movePlaying.ts";
import type { TutorialCoaching } from "./tutorialMatch.ts";

/** How many steps back the coaching is remembered: more than any move the screen can still be playing. */
const KEPT_STEPS = 64;

/** The coaching remembered for the latest step at or before `seq`; undefined when none is. */
export function coachingAt(kept: ReadonlyMap<number, TutorialCoaching>, seq: number): TutorialCoaching | undefined {
  let best: number | undefined;
  for (const step of kept.keys()) if (step <= seq && (best === undefined || step > best)) best = step;
  return best === undefined ? undefined : kept.get(best);
}

/** Remembers `coaching` as the one for step `seq`, and forgets steps long gone. */
export function remember(kept: Map<number, TutorialCoaching>, seq: number, coaching: TutorialCoaching): void {
  kept.set(seq, coaching);
  for (const step of kept.keys()) if (step < seq - KEPT_STEPS) kept.delete(step);
}

/** The coaching to show: `coaching` (the newest, for frame `seq`), or the one for the step the screen still shows. */
export function useHeldCoaching(coaching: TutorialCoaching, seq: number | undefined): TutorialCoaching {
  const showing = useContext(MoveShowing);
  const kept = useRef(new Map<number, TutorialCoaching>());
  // Writing the same pair again draws the same thing, so a second pass over this render (Strict Mode) changes nothing.
  if (seq !== undefined) remember(kept.current, seq, coaching);
  return showing === null ? coaching : (coachingAt(kept.current, showing) ?? coaching);
}
