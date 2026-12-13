// The fuzz check that no step writes the fixed map (#1202). `apply` shares the map with its input instead of copying
// it (the engine's copy.ts, copyState), which keeps hard rule 5 only while nothing writes the map. play.ts runs this
// after every answer, on states it deep-froze the moment the engine returned them: so a step that wrote the map would
// throw there, and one that swapped in another map fails here. That the map still equals the setup's is
// influenceChecks.ts's check.
import type { GameState } from "@terminal-dusk/engine";

/**
 * The map after a step is the very object it was before (both absent in a game without one), and it is frozen, so
 * no step could have written it in place.
 */
export function checkFixedMap(prior: GameState, state: GameState): void {
  const before = prior.public.map;
  const after = state.public.map;
  if (after !== before) throw new Error("the step replaced the fixed map instead of keeping it");
  if (after !== undefined && !deepFrozen(after)) {
    throw new Error("the fixed map is not frozen, so a step could write it");
  }
}

/** True when `value` and everything inside it is frozen. */
function deepFrozen(value: unknown): boolean {
  if (value === null || typeof value !== "object") return true;
  return Object.isFrozen(value) && Object.values(value).every(deepFrozen);
}
