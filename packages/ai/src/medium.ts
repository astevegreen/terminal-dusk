// The Medium tier (docs/architecture.md, Decision 8): Easy's scoring, plus the cards it has not seen and an
// evaluation of the board it would leave, in era-end region scoring terms, and of Escalation. Same inputs and output
// as easyAnswer; the tier is the weights. Sees only its own view and guesses the rest.
import { apply, legalAnswers, pendingFor, reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, HiddenPart, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { bidAnswer } from "./bid.ts";
import { primeBonus } from "./command.ts";
import { credibilityRisk, gapsCost } from "./credibility.ts";
import { answerOps, namedCard } from "./easy.ts";
import { boardValue } from "./evaluate.ts";
import { certainEventCrises, possibleEventCrises } from "./eventRest.ts";
import { guessHidden } from "./guess.ts";
import { drawBranches, unfixedDraw } from "./laterDraws.ts";
import type { Fixed } from "./laterDraws.ts";
import { leadValues } from "./lead.ts";
import { orderAnswer } from "./openingOrder.ts";
import { openingPick, placingOpening } from "./openingPlace.ts";
import { certainCrisis, crisisCost, forcedCrisis, safetyScore } from "./safety.ts";
import { drawVariants } from "./techRace.ts";
import type { MediumWeights } from "./types.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
type Guessed = ReturnType<typeof reconstruct>;

/** The value of winning or losing the game outright: past anything the board can be worth. */
export const GAME_END = 1000;

/**
 * What a crisis `side` causes costs on the board's scale, before its draw: half a game, more than any board swing, less
 * than a won or lost game (#910: interventions in battlegrounds make crises reachable by board-scale answers).
 */
export const CRISIS_ON_BOARD = GAME_END / 2;

/** What a finished game is worth to `side`: nothing for a draw, GAME_END for a win, -GAME_END for a loss. */
function endValue(winner: Side | null, side: Side): number {
  if (winner === null) return 0;
  return winner === side ? GAME_END : -GAME_END;
}

/**
 * How good the state is for `side` after it gives `answer`. An answer that only chooses between ways of spending
 * points (place, realign) is worth the best next answer `depth` steps on. A credibility gap the answer runs into at the
 * turn's end costs gapCost, and one it leaves `side` heading for costs credibilityRisk (credibility.ts, #1151).
 * Each Contingency draw the answer makes past the `fixed` ones is weighed over the numbers left (laterDraws.ts), not
 * taken from the guess's order: a realignment's draws, and a card in play's draw after the action.
 */
function afterValue(
  ruleset: Ruleset,
  state: Guessed,
  side: Side,
  answer: AnswerValue,
  weights: MediumWeights,
  depth: number,
  fixed: Fixed = {},
): number {
  const pending = pendingFor(state, side);
  if (pending === null) return 0;
  const applied = apply(ruleset, state, { decisionId: pending.id, side, value: answer });
  if (!applied.ok) return -Infinity;
  const deck = unfixedDraw(applied.value.events, fixed);
  if (deck !== null) {
    const at = fixed[deck] ?? 0;
    const set = { ...fixed, [deck]: at + 1 };
    return drawBranches(state, deck, at).reduce(
      (sum, b) => sum + b.weight * afterValue(ruleset, b.state, side, answer, weights, depth, set),
      0,
    );
  }
  const next = applied.value.state;
  const { status } = next.public;
  if (status.kind === "over") return endValue(status.winner, side);
  // An answer that makes Escalation reach 6 (an intervention in a battleground) is a crisis for the side that gave it.
  const crises = applied.value.events.filter((e) => e.kind === "escalationCrisis" && e.side === side).length;
  const crisisLoss = crises * (CRISIS_ON_BOARD + weights.crisis * crisisCost(state.public, side));
  // A credibility gap this answer ran into at the turn's end is a loss, as is one it is heading for (credibility.ts).
  const gapLoss = gapsCost(applied.value.events, next.public, side, weights);
  const following = pendingFor(next, side);
  if (depth > 0 && following !== null && (following.kind === "placeInfluence" || following.kind === "realign")) {
    // The placement or realignment that follows (a turn-end trigger's, say) does not undo the crisis this answer caused.
    const values = legalAnswers(ruleset, next, side).map((a) => afterValue(ruleset, next, side, a, weights, depth - 1));
    return Math.max(...values) - crisisLoss - gapLoss;
  }
  // A state that leaves it only cards that must cause a crisis this turn costs one more (#910's rise can do that), as
  // does each crisis the rest of a rival card's event must bring after this answer (eventRest.ts).
  // A crisis the rival may choose to bring in the rest of the event costs half a sure one's board charge (eventRest.ts).
  const hand = next.private[side].hand;
  const certain = following === null ? certainEventCrises(ruleset, next, side) : 0;
  // Never below 0: a sure crisis the static check misses (a rival placing, say) keeps its full charge above.
  const possible = following === null ? Math.max(0, possibleEventCrises(ruleset, next, side) - certain) : 0;
  const forced = (forcedCrisis(ruleset, next.public, hand, side) ? 1 : 0) + certain;
  const cost = weights.crisis * crisisCost(next.public, side);
  return (
    boardValue(next.public, side, weights) -
    crisisLoss -
    gapLoss -
    credibilityRisk(ruleset, next.public, hand, side, weights) -
    forced * (CRISIS_ON_BOARD + cost) -
    possible * (CRISIS_ON_BOARD / 2 + cost)
  );
}

const ATTEMPT: AnswerValue = { kind: "chooseAction", action: "techRace" };

/**
 * What `answer`, an action that draws from `side`'s own Contingency deck, is worth: the board each number left in that
 * deck would leave drawn first (techRace.ts), weighted by its share, looking `depth` answers on (afterValue). So the
 * odds are the public ones, not one guessed order of the deck (A4, #1164).
 */
function drawnValue(
  ruleset: Ruleset,
  view: PlayerView,
  hidden: HiddenPart,
  side: Side,
  answer: AnswerValue,
  weights: MediumWeights,
  depth: number,
): number {
  return drawVariants(view, hidden, side).reduce(
    (sum, v) =>
      sum +
      v.weight *
        afterValue(ruleset, reconstruct(v.view ?? view, v.hidden), side, answer, weights, depth, { [side]: 1 }),
    0,
  );
}

/**
 * What a tech race attempt by `side` is worth: its value over the draws it could make (drawnValue), so the
 * first-there +1 counts by its odds, and a crisis from entering Hypersonics by how likely it is.
 */
export function attemptValue(
  ruleset: Ruleset,
  view: PlayerView,
  hidden: HiddenPart,
  side: Side,
  weights: MediumWeights,
): number {
  return drawnValue(ruleset, view, hidden, side, ATTEMPT, weights, 0);
}

/**
 * Whether `view`'s side can keep a card past this turn once it has picked its lead card: it holds more cards than the
 * plays it owes. When it cannot, every card it keeps is played this turn and a rival's card runs its event either way
 * (a rival's card always does), so leading one hands the rival nothing extra, and lead cards keep their points score.
 */
function canKeep(view: PlayerView): boolean {
  return (view.mine?.hand.length ?? 0) - 1 > view.public.playsPerTurn;
}

/** A legal answer and the score Medium gives it. */
export type Scored = { answer: AnswerValue; score: number };

/**
 * Every legal answer for `side` with its Medium score, in legal-answer order, or null when nothing is pending for it.
 * A score is Easy's `ops * points (answerOps) + rivalCard * (1 if the card is the rival's) + noise * random()` (with `lead`
 * set, a lead card's points term is `lead` times what its event does to the board instead: lead.ts, #1132), plus for a
 * card answer its safety (safety.ts) and `ops` times the Unified command bonus it sets up (command.ts), for a tech race
 * attempt or an intervention its value over the draws it could make (drawnValue, #1164), for passing
 * Hypersonics' extra play nothing (so it is on the cards' scale, and a card safe to play beats it), and for any other
 * answer the board it leaves (evaluate.ts), less the credibility gap it runs into or heads for (credibility.ts, #1151).
 */
export function scoredAnswers(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: MediumWeights,
  random: () => number,
): Scored[] | null {
  if (!view.public.pending.some((decision) => decision.side === side)) return null;
  const hidden = guessHidden(ruleset, view, side, random);
  const state = reconstruct(view, hidden);
  const legal = legalAnswers(ruleset, state, side);
  const leading = (weights.lead ?? 0) > 0 && legal.some((answer) => answer.kind === "chooseCard") && canKeep(view);
  const lead = leading ? leadValues(ruleset, view, hidden, side, weights, random) : null;
  return legal.map((answer) => {
    const card = namedCard(ruleset, answer);
    const rival = card !== null && card.affiliation !== "neutral" && card.affiliation !== side ? 1 : 0;
    // A lead card's points are never spent (#1132): with `lead` set it is worth its event, not its points.
    const worth = lead === null ? weights.ops * answerOps(ruleset, view, side, answer) : weights.lead! * lead(answer);
    let score = worth + weights.rivalCard * rival + weights.noise * random();
    if (card !== null) score += cardSafety(ruleset, view, side, card, answer, weights, lead !== null);
    if (card !== null) score += weights.ops * primeBonus(ruleset, view, side, answer);
    else if (answer.kind === "chooseAction" && answer.action === "techRace") {
      score += attemptValue(ruleset, view, hidden, side, weights);
    } else if (answer.kind === "chooseAction" && answer.action === "intervene") {
      // An intervention draws from the side's own deck too: weigh every draw, not the one this guess put on top (A4).
      score += drawnValue(ruleset, view, hidden, side, answer, weights, 1);
    } else if (answer.kind !== "pass")
      score += afterValue(ruleset, state, side, answer, weights, answer.kind === "chooseAction" ? 1 : 0);
    return { answer, score };
  });
}

/**
 * The safety term of an answer naming `card` (safetyScore). A lead card scored on the board's scale (`leading`) prices
 * a crisis it causes on that scale too: half a game, so no board swing of an event ever buys one (#1132). A crisis the
 * card brings whatever the rival does costs what afterValue charges a sure one, so a crisis that only the rival's raise
 * first could bring ranks above it (#1164's tiers replay); on the lead path that is a second charge, meant: it only
 * widens the gap the same way.
 */
function cardSafety(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  card: CardDef,
  answer: AnswerValue,
  weights: MediumWeights,
  leading: boolean,
): number {
  const safety = safetyScore(ruleset, view, side, card, answer, weights);
  if (safety >= 0) return safety;
  const sure = certainCrisis(ruleset, view, side, card, answer) ? CRISIS_ON_BOARD : 0;
  return safety - (leading ? CRISIS_ON_BOARD : 0) - sure;
}

/** The highest-scoring answer in `scored`; ties go to the earlier one. Null when `scored` is empty. */
export function bestScored(scored: readonly Scored[]): AnswerValue | null {
  let top: Scored | null = null;
  for (const entry of scored) if (top === null || entry.score > top.score) top = entry;
  return top?.answer ?? null;
}

/**
 * The best-scoring legal answer for `side` (scoredAnswers), or null when nothing is pending for it. The opening's bid
 * is a random one (bid.ts), its order the one that plays out better (openingOrder.ts), and an opening placement any
 * one within `openingSlack` of the best (openingPlace.ts).
 */
export function mediumAnswer(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  weights: MediumWeights,
  random: () => number,
): AnswerValue | null {
  const bid = bidAnswer(ruleset, view, side, random);
  if (bid !== null) return bid;
  const order = orderAnswer(ruleset, view, side, weights, random);
  if (order !== null) return order;
  const scored = scoredAnswers(ruleset, view, side, weights, random);
  if (scored === null) return null;
  return placingOpening(view, side)
    ? openingPick(view, side, scored, weights.openingSlack, random)
    : bestScored(scored);
}
