// The coach waits for a move to finish (#885): while the game's screen plays a move or an era's scoring walks, it still
// shows an earlier step, so the coach shows the coaching it had at that step, and takes the newest once the move has
// ended. The tutorial match moves its coaching on as each frame arrives (tutorialMatch.ts), before any screen sees the
// frame, so the coaching is remembered by the step it came with (game/movePlayer/heldAt.tsx).
import { useContext, useRef } from "react";
import { useHeldAt, valueAt } from "../game/movePlayer/heldAt.tsx";
import { MoveShowing } from "../game/movePlayer/movePlaying.ts";
import { NO_COACHING, type TutorialCoaching } from "./tutorialMatch.ts";

export { remember } from "../game/movePlayer/heldAt.tsx";

/** The coaching remembered for the latest step at or before `seq`; undefined when none is. */
export const coachingAt = (kept: ReadonlyMap<number, TutorialCoaching>, seq: number): TutorialCoaching | undefined =>
  valueAt(kept, seq);

/** The coaching once its last words are done with. */
const AFTER_LAST_WORDS: TutorialCoaching = { ...NO_COACHING, over: true, step: "over" };

/** Whether `coaching` is the lesson's last words, "Era 1 scores now": over, and no chapter's own words. */
const isLastWords = (c: TutorialCoaching): boolean => c.over && c.text !== null && c.chapter === null;

/**
 * The coaching to show: `coaching` (the newest, for frame `seq`), or the one for the step the screen still shows. The
 * lesson's last words announce the scoring, so they show while its walk plays, which is on the step before their own
 * frame; once the screen has caught up they are gone, and the coach says the coaching is over.
 */
export function useHeldCoaching(coaching: TutorialCoaching, seq: number | undefined): TutorialCoaching {
  const held = useHeldAt(coaching, seq);
  const showing = useContext(MoveShowing);
  const last = useRef<{ seq: number; coaching: TutorialCoaching } | null>(null);
  if (seq !== undefined && isLastWords(coaching)) last.current = { seq, coaching };
  if (showing !== null && last.current?.seq === showing + 1) return last.current.coaching;
  return seq !== undefined && isLastWords(held) ? AFTER_LAST_WORDS : held;
}
