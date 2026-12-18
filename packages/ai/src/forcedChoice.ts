// Whether a side's pending card choice leaves it no answer that Medium's safety check passes (safety.ts): every card
// it may pick or play would be its own Escalation crisis, at once or forced later this turn. Such a crisis is not
// Medium's choice, so the balance tool's tier checks leave it out (tools/balance/tiers.test.mjs). Reads only the view.
import { legalAnswers, reconstruct } from "@terminal-dusk/engine";
import type { PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { namedCard } from "./easy.ts";
import { guessHidden } from "./guess.ts";
import { seededRandom } from "./random.ts";
import { safetyScore } from "./safety.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/**
 * True when `side` is asked a decision whose every legal answer names a card that safetyScore scores as its own
 * crisis; false when any answer is safe or names no card (a pass, an action), or nothing is pending for it. Which
 * answers are legal does not depend on the hidden cards, so any guess serves.
 */
export function noSafeCard(ruleset: Ruleset, view: PlayerView, side: Side): boolean {
  if (!view.public.pending.some((decision) => decision.side === side)) return false;
  const state = reconstruct(view, guessHidden(ruleset, view, side, seededRandom(1)));
  const legal = legalAnswers(ruleset, state, side);
  return (
    legal.length > 0 &&
    legal.every((answer) => {
      const card = namedCard(ruleset, answer);
      return card !== null && safetyScore(ruleset, view, side, card, answer, MEDIUM_WEIGHTS) < 0;
    })
  );
}
