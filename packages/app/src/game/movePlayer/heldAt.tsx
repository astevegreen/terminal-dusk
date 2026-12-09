// What a page draws beside the game, held to the step the screen shows (#885; Decision (architect) on the #785
// follow-up): while a move plays or an era's scoring walks, the screen still shows an earlier step, so the words beside
// it (the tutorial coach, the online menu's turn and deadline lines) keep that step's, and take the newest once the
// screen catches up. A page's store moves on as each frame arrives, before any screen sees it, so each value is
// remembered by the step it came with, and the game page says which step the screen shows (movePlaying.ts).
import { memo, useContext, useRef } from "react";
import type { ReactNode } from "react";
import { MoveShowing } from "./movePlaying.ts";

/** How many steps back a value is remembered: more than any move the screen can still be playing. */
const KEPT_STEPS = 64;

/** The value remembered for the latest step at or before `seq`; undefined when none is. */
export function valueAt<T>(kept: ReadonlyMap<number, T>, seq: number): T | undefined {
  let best: number | undefined;
  for (const step of kept.keys()) if (step <= seq && (best === undefined || step > best)) best = step;
  return best === undefined ? undefined : kept.get(best);
}

/** Remembers `value` as the one for step `seq`, and forgets steps long gone. */
export function remember<T>(kept: Map<number, T>, seq: number, value: T): void {
  kept.set(seq, value);
  for (const step of kept.keys()) if (step < seq - KEPT_STEPS) kept.delete(step);
}

/** The value to show: `value` (the newest, for frame `seq`), or the one for the step the screen still shows. */
export function useHeldAt<T>(value: T, seq: number | undefined): T {
  const showing = useContext(MoveShowing);
  const kept = useRef(new Map<number, T>());
  // Writing the same pair again draws the same thing, so a second pass over this render (Strict Mode) changes nothing.
  if (seq !== undefined) remember(kept.current, seq, value);
  if (showing === null) return value;
  const held = valueAt(kept.current, showing);
  return held === undefined ? value : held;
}

function HeldAtInner<T>({
  value,
  seq,
  children,
}: Readonly<{ value: T; seq: number | undefined; children: (held: T) => ReactNode }>) {
  return children(useHeldAt(value, seq));
}

/**
 * Draws `children` with the value for the step the screen shows, inside the GamePage that says it. Wrapped in `memo`,
 * like ScoringHold: the test walkers that call function components step over its hook.
 */
export const HeldAt = memo(HeldAtInner) as typeof HeldAtInner;
