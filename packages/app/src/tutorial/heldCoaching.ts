// The coach waits for a move to finish (#885): while the game's screen plays a move or an era's scoring walks, it still
// shows an earlier step, so the coach shows the coaching it had at that step, and takes the newest once the move has
// ended. The tutorial match moves its coaching on as each frame arrives (tutorialMatch.ts), before any screen sees the
// frame, so the coaching is remembered by the step it came with (game/movePlayer/heldAt.tsx).
import { useEffect, useRef, useState } from "react";
import { useHeldAt, valueAt } from "../game/movePlayer/heldAt.tsx";
import { useMoveSpeed } from "../game/movePlayer/SpeedControl.tsx";
import type { TutorialCoaching } from "./tutorialMatch.ts";

export { remember } from "../game/movePlayer/heldAt.tsx";

/** The coaching remembered for the latest step at or before `seq`; undefined when none is. */
export const coachingAt = (kept: ReadonlyMap<number, TutorialCoaching>, seq: number): TutorialCoaching | undefined =>
  valueAt(kept, seq);

/**
 * How long the lesson's Log step stays up at Instant, at least (owner, 13 Dec 2026: hold it a beat at Instant too).
 * Instant plays nothing, and the AI answers at once, so the step would last about 30 ms; at the other speeds the move
 * player holds it while the AI's move plays.
 */
export const INSTANT_HOLD_MS = 2000;

/** What the coach showed last, and when that step began to show. */
export type Shown = Readonly<{ coaching: TutorialCoaching; since: number }>;

/**
 * How many more milliseconds the coaching in `shown` stays up instead of `next`: only a Log step (the one that points
 * at the log), only at Instant, and only until it has been up for INSTANT_HOLD_MS. 0 when nothing is held.
 */
export function instantHoldLeft(shown: Shown | null, next: TutorialCoaching, instant: boolean, now: number): number {
  if (shown === null || !instant || shown.coaching.piece !== "log" || shown.coaching.text === null) return 0;
  if (shown.coaching.step === next.step) return 0;
  return Math.max(0, shown.since + INSTANT_HOLD_MS - now);
}

/**
 * The coaching to show: `coaching` (the newest, for frame `seq`), or the one for the step the screen still shows
 * while a move plays; at Instant a Log step also stays up for INSTANT_HOLD_MS (instantHoldLeft).
 */
export const useHeldCoaching = (coaching: TutorialCoaching, seq: number | undefined): TutorialCoaching => {
  const held = useHeldAt(coaching, seq);
  const instant = useMoveSpeed() === "instant";
  const shown = useRef<Shown | null>(null);
  const [, wake] = useState(0);
  const now = Date.now();
  const left = instantHoldLeft(shown.current, held, instant, now);
  const out = left > 0 ? shown.current!.coaching : held;
  const since = shown.current?.coaching.step === out.step ? shown.current.since : now;
  shown.current = { coaching: out, since };
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => wake((n) => n + 1), left);
    return () => clearTimeout(timer);
  }, [left]);
  return out;
};
