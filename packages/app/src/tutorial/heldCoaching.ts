// The coach waits for a move to finish (#885): while the game's screen plays a move or an era's scoring walks, it still
// shows an earlier step, so the coach shows the coaching it had at that step, and takes the newest once the move has
// ended. The tutorial match moves its coaching on as each frame arrives (tutorialMatch.ts), before any screen sees the
// frame, so the coaching is remembered by the step it came with (game/movePlayer/heldAt.tsx).
import { useHeldAt, valueAt } from "../game/movePlayer/heldAt.tsx";
import type { TutorialCoaching } from "./tutorialMatch.ts";

export { remember } from "../game/movePlayer/heldAt.tsx";

/** The coaching remembered for the latest step at or before `seq`; undefined when none is. */
export const coachingAt = (kept: ReadonlyMap<number, TutorialCoaching>, seq: number): TutorialCoaching | undefined =>
  valueAt(kept, seq);

/** The coaching to show: `coaching` (the newest, for frame `seq`), or the one for the step the screen still shows. */
export const useHeldCoaching = (coaching: TutorialCoaching, seq: number | undefined): TutorialCoaching =>
  useHeldAt(coaching, seq);
