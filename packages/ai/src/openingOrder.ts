// The opening's order (#1097; docs/design/core-loop.md, "Before turn 1: the opening"): the bid's winner chooses whether
// it places its opening influence first or second. Medium and Hard (Decision (architect) on #1097) play the whole
// opening out both ways on one guess of what they cannot see, each side placing greedily by its own board value
// (Easy's placementGain, kept to openingFocus), and take the order that leaves them the better board; a tie goes to
// "second". No noise and no other use of random, so a seed and a view always give the same answer. Easy needs none of
// this: an answer that names no card is scored by its noise alone, so it picks either order at random.
import { apply, legalAnswers, pendingFor, reconstruct, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { placementGain } from "./easy.ts";
import { boardValue } from "./evaluate.ts";
import { guessHidden } from "./guess.ts";
import { openingFocus } from "./openingPlace.ts";
import type { MediumWeights } from "./types.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
type Guessed = ReturnType<typeof reconstruct>;

/** More placements than any opening holds: the playout stops here whatever happens. */
const PLACEMENT_LIMIT = 200;

/**
 * Medium's and Hard's answer when `side`'s waiting decision is the opening's order: the order whose played-out
 * opening leaves the better board for `side` (boardValue with `weights`), "second" on a tie. Null for any other decision.
 */
export function orderAnswer(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: MediumWeights,
  random: () => number,
): AnswerValue | null {
  const valued = orderValues(ruleset, view, side, weights, random);
  if (valued === null) return null;
  let best = valued.find((v) => v.answer.kind === "openingOrder" && v.answer.place === "second") ?? valued[0];
  for (const entry of valued) if (best === undefined || entry.value > best.value) best = entry;
  return best?.answer ?? null;
}

/**
 * Each legal order for `side` with the board value its played-out opening leaves `side`, in legal-answer order (first,
 * then second); null when `side`'s waiting decision is not the opening's order.
 */
export function orderValues(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: MediumWeights,
  random: () => number,
): { answer: AnswerValue; value: number }[] | null {
  const decision = view.public.pending.find((d) => d.side === side);
  if (decision?.kind !== "openingOrder") return null;
  const state = reconstruct(view, guessHidden(ruleset, view, side, random));
  return legalAnswers(ruleset, state, side).map((answer) => ({
    answer,
    value: playedOut(ruleset, state, side, answer, weights),
  }));
}

/** `side`'s board value once it has answered `answer` and both sides have placed their opening greedily. */
function playedOut(ruleset: Ruleset, state: Guessed, side: Side, answer: AnswerValue, weights: MediumWeights): number {
  const decision = pendingFor(state, side);
  if (decision === null) return -Infinity;
  const chosen = apply(ruleset, state, { decisionId: decision.id, side, value: answer });
  if (!chosen.ok) return -Infinity;
  let current = chosen.value.state;
  for (let i = 0; i < PLACEMENT_LIMIT && current.public.opening !== undefined; i++) {
    const next = current.public.pending[0];
    if (next?.kind !== "placeInfluence") break;
    const value = greedyPlacement(ruleset, current, next.side);
    if (value === null) break;
    const placed = apply(ruleset, current, { decisionId: next.id, side: next.side, value });
    if (!placed.ok) break;
    current = placed.value.state;
  }
  return boardValue(current.public, side, weights);
}

/** `placer`'s placement that adds the most board value for it, kept to openingFocus; ties go to the earlier answer. */
function greedyPlacement(ruleset: Ruleset, state: Guessed, placer: Side): AnswerValue | null {
  const legal = legalAnswers(ruleset, state, placer);
  const focus = openingFocus(viewFor(state, placer), placer, legal);
  const gain = placementGain(ruleset, state, placer);
  let best: AnswerValue | null = null;
  let bestGain = -Infinity;
  for (const answer of legal) {
    if (!focus(answer)) continue;
    const g = gain(answer);
    if (g > bestGain) {
      best = answer;
      bestGain = g;
    }
  }
  return best;
}
