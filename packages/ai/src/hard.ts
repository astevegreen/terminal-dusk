// The Hard tier (docs/architecture.md, Decision 8): for a card choice, Medium's best few answers are each played out a
// few card plays ahead (rollout.ts) on many guesses of what it cannot see, and the one with the best average wins.
// Every other decision is answered as Medium would, with Hard's weights. Sees only its own view and guesses the rest.
// The search's size is a count (guesses times candidates), so a seed and a view always give the same answer; a clock,
// when one is passed in, can only stop it early. The package never reads a clock itself.
import { reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { bidAnswer } from "./bid.ts";
import { namedCard } from "./easy.ts";
import { guessHidden, withRivalPick } from "./guess.ts";
import { bestScored, scoredAnswers } from "./medium.ts";
import { orderAnswer } from "./openingOrder.ts";
import { openingPick, placingOpening } from "./openingPlace.ts";
import type { Scored } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { rollout } from "./rollout.ts";
import { certainCrisis } from "./safety.ts";
import type { HardWeights } from "./types.ts";

/** Milliseconds from some fixed moment; only differences are used. */
export type Clock = () => number;

/** The answers a search tries: playing a card, or passing up Hypersonics' extra play. */
const searched = (answer: AnswerValue): boolean =>
  answer.kind === "chooseCard" || answer.kind === "playCardAs" || answer.kind === "pass";

/**
 * The answers worth searching: every one but those that bring `side` a crisis whatever the rival does (certainCrisis),
 * unless all of them do. A playout can rate a sure crisis above a safe card on its luck; Decision 8's Hard never loses
 * to its own crisis (#1164's arena replay: seed w12l, game 38, a rival +1 card played at Escalation 5).
 */
export function withoutSureCrises(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  ranked: AnswerValue[],
): AnswerValue[] {
  const safe = ranked.filter((answer) => {
    const card = namedCard(ruleset, answer);
    return card === null || !certainCrisis(ruleset, view, side, card, answer);
  });
  return safe.length > 0 ? safe : ranked;
}

/** `scored`'s answers from Medium's best to worst; ties keep their legal-answer order. */
const byScore = (scored: readonly Scored[]): AnswerValue[] =>
  scored
    .map((entry, i) => ({ ...entry, i }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((entry) => entry.answer);

/**
 * Hard's answer for `side`, or null when nothing is pending for it. The opening's bid is a random one (bid.ts), never
 * searched; its order is chosen as Medium chooses it, with Hard's weights (openingOrder.ts); and an opening placement
 * is picked as Medium picks it (openingPlace.ts). A decision whose answers are not
 * all card plays or passes gets Medium's answer. Otherwise the top `weights.candidates` answers by Medium's score are each played out
 * (rollout) on `weights.guesses` guessed hidden parts, guess by guess, every candidate on a guess facing the same luck.
 * The best average over the finished guesses wins, ties going to Medium's order; with no finished guess, Medium's
 * best. With `now`, the search stops once `weights.timeMs` milliseconds have passed, dropping a half-finished guess.
 */
export function hardAnswer(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: HardWeights,
  random: () => number,
  now?: Clock,
): AnswerValue | null {
  const bid = bidAnswer(ruleset, view, side, random);
  if (bid !== null) return bid;
  const order = orderAnswer(ruleset, view, side, weights, random);
  if (order !== null) return order;
  // The clock runs from here, so what Medium's look at each play's event takes comes out of the playouts' time (#1106).
  const started = now?.() ?? 0;
  const scored = scoredAnswers(ruleset, view, side, weights, random);
  if (scored === null) return null;
  if (placingOpening(view, side)) return openingPick(view, side, scored, weights.openingSlack, random);
  if (!scored.every((entry) => searched(entry.answer))) return bestScored(scored);
  const candidates = withoutSureCrises(ruleset, view, side, byScore(scored)).slice(0, weights.candidates);
  if (candidates.length <= 1) return candidates[0] ?? null;
  const { totals, finished } = playOutGuesses(ruleset, view, side, weights, random, candidates, started, now);
  if (finished === 0) return candidates[0]!;
  let top = 0;
  for (let i = 1; i < candidates.length; i++) if (totals[i]! > totals[top]!) top = i;
  return candidates[top]!;
}

/**
 * Plays every candidate out on each guessed hidden part, one guess at a time, until the guesses or the time since
 * `started` run out.
 * Returns each candidate's summed value over the finished guesses, and how many guesses finished; a guess cut short
 * by the clock counts for none of them.
 */
function playOutGuesses(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: HardWeights,
  random: () => number,
  candidates: readonly AnswerValue[],
  started: number,
  now?: Clock,
): { totals: number[]; finished: number } {
  const outOfTime = (): boolean => now !== undefined && now() - started >= weights.timeMs;
  const totals = candidates.map(() => 0);
  let finished = 0;
  for (let g = 0; g < weights.guesses && !outOfTime(); g++) {
    const luck = Math.floor(random() * 2 ** 32);
    const state = reconstruct(view, withRivalPick(guessHidden(ruleset, view, side, random), view, side, random));
    const values: number[] = [];
    for (const candidate of candidates) {
      if (outOfTime()) return { totals, finished };
      values.push(rollout(ruleset, state, side, candidate, weights, weights.rounds, seededRandom(luck)).value);
    }
    values.forEach((value, i) => (totals[i] = totals[i]! + value));
    finished++;
  }
  return { totals, finished };
}
