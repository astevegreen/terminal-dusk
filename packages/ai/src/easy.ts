// The Easy tier (docs/architecture.md, Decision 8): score every legal answer with a small evaluation
// plus random noise, and take the best. It sees only its own view and guesses the rest.
import { apply, legalAnswers, pendingFor, pointsBonus, reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { bidAnswer } from "./bid.ts";
import { boardValue } from "./evaluate.ts";
import { guessHidden } from "./guess.ts";
import { causesOwnCrisis, interventionChance } from "./interventionOdds.ts";
import { openingFocus } from "./openingPlace.ts";
import { safetyScore } from "./safety.ts";
import type { Weights } from "./types.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
type Guessed = ReturnType<typeof reconstruct>;

/**
 * An intervention's odds count from an even chance: a likely one scores above the menu's other answers and an unlikely
 * one below, so Easy prefers targets it can beat without intervening more often overall.
 */
const EVEN_CHANCE = 0.5;

/** The card an answer names, or null for an answer that names none. */
export function namedCard(ruleset: Ruleset, value: AnswerValue): CardDef | null {
  if (value.kind !== "chooseCard" && value.kind !== "playCardAs") return null;
  return ruleset.cards.find((card) => card.id === value.card) ?? null;
}

/**
 * The points an answer's card is worth to `side`: its printed ops, plus what the side's ability adds now when the
 * answer plays it for its points (Unified command, #602). A rival's card is always played for its points.
 */
export function answerOps(ruleset: Ruleset, view: PlayerView, side: Side, answer: AnswerValue): number {
  const card = namedCard(ruleset, answer);
  if (card === null) return 0;
  const rival = card.affiliation !== "neutral" && card.affiliation !== side;
  const forPoints = answer.kind === "playCardAs" && (answer.as === "points" || rival);
  return card.ops + (forPoints ? pointsBonus(view.public, side) : 0);
}

/**
 * The best-scoring legal answer for `side`, or null when nothing is pending for it. A score is `ops * the card's
 * points (answerOps) + rivalCard * (1 if the card is the rival's) + noise * random()`; ties go to the earlier answer.
 * An intervention adds `odds * (its chance of a result of 1 or more - EVEN_CHANCE)` (interventionOdds.ts); with `odds`
 * set, one with no chance at all, or that would be the side's own crisis, is skipped while any other answer is legal
 * (#1090); with `avoidCrisis` set, so is a card answer that would be its own crisis (ownCrisis, #1164) while a safe
 * answer is legal. A placement adds `place * the board value it adds` (placementGain), and an opening placement keeps
 * to openingPlace.ts's focus (#1104). Other answers that name no card depend on the noise alone, the opening's order
 * (#1097) among them, so Easy places first or second at random. The opening's bid is a random one (bid.ts).
 */
export function easyAnswer(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: Weights,
  random: () => number,
): AnswerValue | null {
  if (!view.public.pending.some((decision) => decision.side === side)) return null;
  const bid = bidAnswer(ruleset, view, side, random);
  if (bid !== null) return bid;
  const state = reconstruct(view, guessHidden(ruleset, view, side, random));
  let best: AnswerValue | null = null;
  let bestScore = -Infinity;
  const legal = legalAnswers(ruleset, state, side);
  const chances = legal.map((answer) => chanceOf(view, side, answer));
  const skip = skipped(ruleset, view, side, weights, legal, chances);
  const placing = placementGain(ruleset, state, side);
  const focus = openingFocus(view, side, legal);
  for (const [i, answer] of legal.entries()) {
    const chance = chances[i] ?? null;
    if (skip[i] || !focus(answer)) continue;
    const card = namedCard(ruleset, answer);
    const ops = answerOps(ruleset, view, side, answer);
    const rival = card !== null && card.affiliation !== "neutral" && card.affiliation !== side ? 1 : 0;
    const odds = chance === null ? 0 : (weights.odds ?? 0) * (chance - EVEN_CHANCE);
    const place = (weights.place ?? 0) * placing(answer);
    const score = weights.ops * ops + weights.rivalCard * rival + odds + place + weights.noise * random();
    if (score > bestScore) {
      best = answer;
      bestScore = score;
    }
  }
  return best;
}

/**
 * For a placement answer, how much better the board is for `side` after it (evaluate.ts's boardValue, read with
 * Medium's board weights); 0 for any other answer. Medium and Hard also play the opening out with it (openingOrder.ts).
 */
export function placementGain(ruleset: Ruleset, state: Guessed, side: Side): (answer: AnswerValue) => number {
  const pending = pendingFor(state, side);
  if (pending?.kind !== "placeInfluence") return () => 0;
  const before = boardValue(state.public, side, MEDIUM_WEIGHTS);
  return (answer) => {
    const applied = apply(ruleset, state, { decisionId: pending.id, side, value: answer });
    return applied.ok ? boardValue(applied.value.state.public, side, MEDIUM_WEIGHTS) - before : 0;
  };
}

/**
 * Which of `legal` Easy leaves out: with `odds` set, a hopeless intervention (`chances` 0) while any has a chance
 * (#1090); with `avoidCrisis` set, a card answer that would be its own crisis (ownCrisis, #1164) while an answer it
 * keeps is neither.
 */
function skipped(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: Weights,
  legal: readonly AnswerValue[],
  chances: readonly (number | null)[],
): boolean[] {
  const anyChance = weights.odds !== undefined && chances.some((chance) => chance !== 0);
  const hopeless = chances.map((chance) => anyChance && chance === 0);
  const crisis = legal.map((answer) => weights.avoidCrisis === true && ownCrisis(ruleset, view, side, answer));
  const safeLeft = legal.some((_, i) => !hopeless[i] && !crisis[i]);
  return legal.map((_, i) => hopeless[i]! || (safeLeft && crisis[i]!));
}

/**
 * Whether `answer` names a card whose pick or play would be `side`'s own Escalation crisis, at once or forced later
 * this turn, as Medium's safety check sees it (safety.ts; #1164, Decision 8: no tier loses to its own blunder).
 */
function ownCrisis(ruleset: Ruleset, view: PlayerView, side: Side, answer: AnswerValue): boolean {
  const card = namedCard(ruleset, answer);
  return card !== null && safetyScore(ruleset, view, side, card, answer, MEDIUM_WEIGHTS) < 0;
}

/**
 * An intervention answer's chance of a result of 1 or more (interventionOdds.ts), counted as none when it would be
 * the side's own crisis (a sure loss of score, like a hopeless try); null for any other answer.
 */
function chanceOf(view: PlayerView, side: Side, answer: AnswerValue): number | null {
  if (answer.kind !== "chooseAction" || answer.action !== "intervene") return null;
  if (causesOwnCrisis(view, answer.country)) return 0;
  const decision = view.public.pending.find((d) => d.side === side && d.kind === "chooseAction");
  const points = decision !== undefined && "points" in decision.options ? decision.options.points : 0;
  return interventionChance(view, side, answer.country, points);
}
