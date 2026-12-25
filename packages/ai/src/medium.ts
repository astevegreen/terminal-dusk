// The Medium tier (docs/architecture.md, Decision 8): Easy's scoring, plus the cards it has not seen and an
// evaluation of the board it would leave, in era-end region scoring terms, and of Escalation. Same inputs and output
// as easyAnswer; the tier is the weights. Sees only its own view and guesses the rest.
import { apply, legalAnswers, pendingFor, reconstruct } from "@terminal-dusk/engine";
import type {
  AnswerValue,
  CardDef,
  CountryId,
  HiddenPart,
  PlaceOptions,
  PlayerView,
  Ruleset,
  Side,
} from "@terminal-dusk/engine";
import { bidAnswer } from "./bid.ts";
import { primeBonus } from "./command.ts";
import { credibilityRisk, gapsCost } from "./credibility.ts";
import { answerOps, namedCard } from "./easy.ts";
import { boardValue, boardValueWith } from "./evaluate.ts";
import { eventLook, winToCome } from "./eventLook.ts";
import { certainEventCrises, possibleEventCrises } from "./eventRest.ts";
import { guessHidden } from "./guess.ts";
import { drawBranches, unfixedDraw } from "./laterDraws.ts";
import type { Fixed } from "./laterDraws.ts";
import { leadValues } from "./lead.ts";
import { orderAnswer } from "./openingOrder.ts";
import { isMiddlePlacement } from "./middlePlacement.ts";
import { openingPick, placingOpening } from "./openingPlace.ts";
import { certainCrisis, crisisCost, forcedCrisis, safetyScore } from "./safety.ts";
import { drawVariants } from "./techRace.ts";
import type { MediumWeights } from "./types.ts";
import { CRISIS_ON_BOARD, crisesOf, crisisBeyondScore, endValue, leanAfter } from "./worth.ts";

export { CRISIS_ON_BOARD } from "./worth.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
type Guessed = ReturnType<typeof reconstruct>;

/** The draws already set, and what the rules made of the answer in the state, when that has been worked out already. */
type Sofar = { fixed: Fixed; known?: ReturnType<typeof apply> | undefined };
const NOTHING_SET: Sofar = { fixed: {} };
/** What the rules made of an answer they accepted. */
type Applied = Extract<ReturnType<typeof apply>, { ok: true }>["value"];

/**
 * How good the state is for `side` after it gives `answer`: the board, and where the score track stands (leanAfter), so
 * an answer that moves the track counts by its move. The track is counted here and never in boardValue, which the
 * lead card's look and Hard's playouts add their own score to. An answer that only chooses between ways of spending
 * points (place, realign) is worth the best next answer `depth` steps on. A credibility gap the answer runs into at the
 * turn's end costs gapCost, and one it leaves `side` heading for costs credibilityRisk (credibility.ts, #1151).
 * Each Contingency draw the answer makes past the ones already set (`sofar`) is weighed over the numbers left
 * (laterDraws.ts), not taken from the guess's order: a realignment's draws, and a card in play's draw after the action.
 */
export function afterValue(
  ruleset: Ruleset,
  state: Guessed,
  side: Side,
  answer: AnswerValue,
  weights: MediumWeights,
  depth: number,
  sofar: Sofar = NOTHING_SET,
): number {
  const { fixed, known } = sofar;
  const pending = pendingFor(state, side);
  if (pending === null) return 0;
  const applied = known ?? apply(ruleset, state, { decisionId: pending.id, side, value: answer });
  if (!applied.ok) return -Infinity;
  const deck = unfixedDraw(applied.value.events, fixed);
  if (deck !== null) {
    const at = fixed[deck] ?? 0;
    const set = { ...fixed, [deck]: at + 1 };
    // The branch that keeps the guess's own order is this very state, so what the answer does there is known.
    const from = (b: Guessed): Sofar => ({ fixed: set, known: b === state ? applied : undefined });
    return drawBranches(state, deck, at).reduce(
      (sum, b) => sum + b.weight * afterValue(ruleset, b.state, side, answer, weights, depth, from(b.state)),
      0,
    );
  }
  const { state: next, events } = applied.value;
  const { status } = next.public;
  // An answer that ends the game pays for its crisis too, so the same win without one ranks above it.
  if (status.kind === "over") return endValue(status.winner, side) - crisisLoss(state, events, side, weights);
  const following = pendingFor(next, side);
  if (depth > 0 && following !== null && (following.kind === "placeInfluence" || following.kind === "realign")) {
    const values =
      following.kind === "placeInfluence" && depth === 1
        ? placementValues(ruleset, next, side, weights)
        : legalAnswers(ruleset, next, side).map((a) => afterValue(ruleset, next, side, a, weights, depth - 1));
    // The placement or realignment that follows (a turn-end trigger's, say) does not undo the crisis this answer caused.
    return (
      Math.max(...values) - crisisLoss(state, events, side, weights) - gapsCost(events, next.public, side, weights)
    );
  }
  return besideBoard(ruleset, state, applied.value, side, weights)(boardValue(next.public, side, weights));
}

/**
 * What the crises among `events` cost `side`: an answer that makes Escalation reach 6 (an intervention in a
 * battleground) is one for the side that gave it. Its draw has moved the score already, so only the rest of its cost is
 * charged (crisisBeyondScore).
 */
function crisisLoss(before: Guessed, events: Applied["events"], side: Side, weights: MediumWeights): number {
  return crisesOf(events, side) * (CRISIS_ON_BOARD + crisisBeyondScore(before.public, side, weights));
}

/**
 * The score of what the rules made of an answer in `before`, but for its board: a function from the board's value to
 * the score. One order of sums, so a board's value put in from elsewhere (placementValues) rounds as its own does.
 */
function besideBoard(
  ruleset: Ruleset,
  before: Guessed,
  { state: next, events }: Applied,
  side: Side,
  weights: MediumWeights,
): (board: number) => number {
  const lean = weights.region * leanAfter(before.public, events, side);
  const crisis = crisisLoss(before, events, side, weights);
  // A credibility gap this answer ran into at the turn's end is a loss, as is one it is heading for (credibility.ts).
  const gap = gapsCost(events, next.public, side, weights);
  // A state that leaves it only cards that must cause a crisis this turn costs one more (#910's rise can do that), as
  // does each crisis the rest of a rival card's event must bring after this answer (eventRest.ts).
  // A crisis the rival may choose to bring in the rest of the event costs half a sure one's board charge (eventRest.ts).
  const following = pendingFor(next, side);
  const hand = next.private[side].hand;
  const certain = following === null ? certainEventCrises(ruleset, next, side) : 0;
  // Never below 0: a sure crisis the static check misses (a rival placing, say) keeps its full charge above.
  const possible = following === null ? Math.max(0, possibleEventCrises(ruleset, next, side) - certain) : 0;
  const forced = (forcedCrisis(ruleset, next.public, hand, side) ? 1 : 0) + certain;
  const cost = weights.crisis * crisisCost(next.public, side);
  const risk = credibilityRisk(ruleset, next.public, hand, side, weights);
  const sure = forced * (CRISIS_ON_BOARD + cost);
  const maybe = possible * (CRISIS_ON_BOARD / 2 + cost);
  return (board) => board + lean - crisis - gap - risk - sure - maybe;
}

/**
 * What each of `side`'s placements in `state` is worth, as afterValue at depth 0 has it, in legal-answer order. Middle
 * placements (middlePlacement.ts) differ only in their country's part of the board, so the rules are asked about one
 * and the rest are scored from it: the same numbers for far fewer calls (#1106).
 */
export function placementValues(ruleset: Ruleset, state: Guessed, side: Side, weights: MediumWeights): number[] {
  const pending = pendingFor(state, side);
  if (pending?.kind !== "placeInfluence") return [];
  const options = pending.options as PlaceOptions;
  const gain = side === "lio" ? { lio: 1, sae: 0 } : { lio: 0, sae: 1 };
  const fromOne = (answer: AnswerValue): ((country: CountryId) => number) | null => {
    const applied = apply(ruleset, state, { decisionId: pending.id, side, value: answer });
    if (!applied.ok) return null;
    const score = besideBoard(ruleset, state, applied.value, side, weights);
    const boardWith = boardValueWith(state.public, side, weights);
    return (country) => score(boardWith(country, gain));
  };
  let middle: ((country: CountryId) => number) | null = null;
  return legalAnswers(ruleset, state, side).map((answer) => {
    if (answer.kind === "placeInfluence" && isMiddlePlacement(state.public, side, options, answer.country)) {
      middle ??= fromOne(answer);
      if (middle !== null) return middle(answer.country);
    }
    return afterValue(ruleset, state, side, answer, weights, 0);
  });
}

const ATTEMPT: AnswerValue = { kind: "chooseAction", action: "techRace" };

/** One way the first draw from a side's own deck can go: the guessed state with its number on top, and its chance. */
type Drawn = { state: Guessed; weight: number };

/** The ways the first draw from `side`'s own Contingency deck can go (techRace.ts), the same for every such action. */
function drawnStates(view: PlayerView, hidden: HiddenPart, side: Side): Drawn[] {
  return drawVariants(view, hidden, side).map((v) => ({
    state: reconstruct(v.view ?? view, v.hidden),
    weight: v.weight,
  }));
}

/**
 * What `answer`, an action that draws from `side`'s own Contingency deck, is worth: the board each number left in that
 * deck would leave drawn first (`drawn`, from drawnStates), weighted by its share, looking `depth` answers on
 * (afterValue). So the odds are the public ones, not one guessed order of the deck (A4, #1164).
 */
function drawnValue(
  ruleset: Ruleset,
  drawn: readonly Drawn[],
  side: Side,
  answer: AnswerValue,
  weights: MediumWeights,
  depth: number,
): number {
  return drawn.reduce(
    (sum, d) => sum + d.weight * afterValue(ruleset, d.state, side, answer, weights, depth, { fixed: { [side]: 1 } }),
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
  return drawnValue(ruleset, drawnStates(view, hidden, side), side, ATTEMPT, weights, 0);
}

/**
 * Whether `view`'s side can keep a card past this turn once it has picked its lead card: it holds more cards than the
 * plays it owes. When it cannot, every card it keeps is played this turn and a rival's card runs its event either way
 * (a rival's card always does), so leading one hands the rival nothing extra, and lead cards keep their points score.
 */
function canKeep(view: PlayerView): boolean {
  return (view.mine?.hand.length ?? 0) - 1 > view.public.playsPerTurn;
}

/**
 * Added to each safe card of Hypersonics' extra play that the look has valued: past any swing of the board, so a side
 * with a safe card plays it rather than pass, as when it scored its points. A card that risks a crisis gets none.
 */
const EXTRA_PLAY = CRISIS_ON_BOARD / 2;

/** A legal answer and the score Medium gives it. */
export type Scored = { answer: AnswerValue; score: number };

/**
 * Every legal answer for `side` with its Medium score, in legal-answer order, or null when nothing is pending for it.
 * A score is Easy's `ops * points (answerOps) + rivalCard * (1 if the card is the rival's) + noise * random()` (with `lead`
 * set, a lead card's points term is `lead` times what its event does to the board instead: lead.ts, #1132; with `events`
 * set, the points term of a card play, and of a yes or no or the order inside an event, is `events` times what the play
 * comes to: eventLook.ts, #1106), plus for a card answer its safety (safety.ts) and `ops` (with `events` set, `point`)
 * times the Unified command bonus it sets up (command.ts), for a tech race
 * attempt or an intervention its value over the draws it could make (drawnValue, #1164), for passing
 * Hypersonics' extra play nothing more (a card safe to play beats it, EXTRA_PLAY), and for any other
 * answer the board it leaves (evaluate.ts) and where the score track then stands (worth.ts), less the credibility gap it runs into or heads for (credibility.ts, #1151).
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
  const look = (weights.events ?? 0) > 0 ? eventLook(ruleset, state, side, weights) : null;
  // The look never values a lead card (eventLook), so at most one of the two is set.
  let scale: Scale = "points";
  if (lead !== null) scale = "lead";
  else if (look !== null) scale = "look";
  // Every intervention and the tech race attempt draw first from the same deck, so its draws are rebuilt once.
  let drawn: Drawn[] | null = null;
  const draws = (): Drawn[] => (drawn ??= drawnStates(view, hidden, side));
  const mayPass = legal.some((answer) => answer.kind === "pass");
  /** What an answer that names no card is worth, past its points: its look, its draws or the board it leaves. */
  const unnamed = (answer: AnswerValue): number => {
    if (look !== null || answer.kind === "pass") return 0;
    if (answer.kind !== "chooseAction") return afterValue(ruleset, state, side, answer, weights, 0);
    // An intervention draws from the side's own deck too: weigh every draw, not the one this guess put on top (A4).
    if (answer.action === "intervene") return drawnValue(ruleset, draws(), side, answer, weights, 1);
    const after =
      answer.action === "techRace"
        ? drawnValue(ruleset, draws(), side, answer, weights, 0)
        : afterValue(ruleset, state, side, answer, weights, 1);
    // A value past a crisis's counts the game's end already.
    if ((weights.events ?? 0) === 0 || after > CRISIS_ON_BOARD) return after;
    return after + winToCome(ruleset, state, side, answer, weights);
  };
  return legal.map((answer) => {
    const card = namedCard(ruleset, answer);
    const rival = card !== null && card.affiliation !== "neutral" && card.affiliation !== side ? 1 : 0;
    // A lead card's points are never spent (#1132): with `lead` set it is worth its event, not its points.
    // Nor are a play's points worth a set number (#1106): with `events` set the play is worth what it comes to.
    let worth = weights.ops * answerOps(ruleset, view, side, answer);
    if (lead !== null) worth = weights.lead! * lead(answer);
    else if (look !== null) worth = weights.events! * look(answer);
    const score = worth + weights.rivalCard * rival + weights.noise * random();
    if (card === null) return { answer, score: score + unnamed(answer) };
    const safety = cardSafety(ruleset, view, side, card, answer, weights, scale);
    const point = look === null ? weights.ops : (weights.point ?? 0);
    const extra = look !== null && safety >= 0 && mayPass ? EXTRA_PLAY : 0;
    return { answer, score: score + safety + extra + point * primeBonus(ruleset, view, side, answer) };
  });
}

/** What a card answer's worth is measured by: its points, what leading it does (lead.ts), or the look (eventLook.ts). */
type Scale = "points" | "lead" | "look";

/**
 * The safety term of an answer naming `card` (safetyScore). A lead card scored on the board's scale ("lead") prices
 * a crisis it causes on that scale too: half a game, so no board swing of an event ever buys one (#1132). A crisis the
 * card brings whatever the rival does costs what afterValue charges a sure one, so a crisis that only the rival's raise
 * first could bring ranks above it (#1164's tiers replay); on the lead path that is a second charge, meant: it only
 * widens the gap the same way. A play that the look has valued ("look") has met the flat loss of its crises there; what
 * safetyScore takes for the crisis's own draw stays on top, small and on the careful side.
 */
function cardSafety(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  card: CardDef,
  answer: AnswerValue,
  weights: MediumWeights,
  scale: Scale,
): number {
  const safety = safetyScore(ruleset, view, side, card, answer, weights);
  if (safety >= 0 || scale === "look") return safety;
  const sure = certainCrisis(ruleset, view, side, card, answer) ? CRISIS_ON_BOARD : 0;
  return safety - (scale === "lead" ? CRISIS_ON_BOARD : 0) - sure;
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
