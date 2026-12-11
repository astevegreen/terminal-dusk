// The opening's bid (docs/design/core-loop.md, "Before turn 1: the opening"; #1073): every tier bids one of the
// numbers left in its own Contingency deck, uniformly at random, with its own generator (Decision (architect) on
// #1073). Never scored, never searched and never the noise weight, so the bid always varies: two AIs bidding the same
// way every time could tie for ever, since a tie bids again and the decks reshuffle as usual.
import { legalAnswers, reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { guessHidden } from "./guess.ts";

/** A random legal bid when `side`'s waiting decision is the opening's bid; null for any other decision. */
export function bidAnswer(ruleset: Ruleset, view: PlayerView, side: Side, random: () => number): AnswerValue | null {
  const decision = view.public.pending.find((d) => d.side === side);
  if (decision?.kind !== "bidContingency") return null;
  const legal = legalAnswers(ruleset, reconstruct(view, guessHidden(ruleset, view, side, random)), side);
  return legal[Math.floor(random() * legal.length)] ?? null;
}
