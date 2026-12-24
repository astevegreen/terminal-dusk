// The Medium tier's Escalation safety (docs/design/map-and-points.md, "Escalation"): a raise to 6 is a crisis that
// costs the side that caused it the number it draws from its own Contingency deck, so Medium never makes one itself.
// Uses the cards it has not seen to tell whether a high Escalation is a danger to the rival (unseen.ts).
import { isBattleground, isRegionClosed, leadTieFirst } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, CardId, PlayerView, PublicState, Ruleset, Side } from "@terminal-dusk/engine";
import { ESCALATION_MAX } from "./ruleNumbers.ts";
import { escalationEffect, rivalSpendsBeforeRaise, unseenCards } from "./unseen.ts";
import type { MediumWeights } from "./types.ts";

/**
 * How far the rival's opening card can raise Escalation before Medium's own opening event runs: one intervention in a
 * battleground (#910), when the rival plays it for points.
 */
const RIVAL_OPENING_RAISE = 1;
/** The draw a deck with nothing left to go on would give, on average (draws run 1 to 6). */
const DEFAULT_DRAW = 3.5;

/** Whether the card's event runs when `answer` names it: an opening pick, a played event, or a rival's card played for points. */
function eventRuns(card: CardDef, answer: AnswerValue, side: Side): boolean {
  if (answer.kind === "chooseCard") return true;
  if (answer.kind !== "playCardAs") return false;
  return answer.as === "event" || (card.affiliation !== "neutral" && card.affiliation !== side);
}

/**
 * Whether the rival's opening card may resolve before `card`, Medium's opening pick: the engine resolves more ops first,
 * and on a tie the side leadTieFirst names. The rival's pick is secret, so any card `side` has not seen may be it.
 */
function rivalMayOpenFirst(ruleset: Ruleset, view: PlayerView, side: Side, card: CardDef): boolean {
  const most = Math.max(-1, ...unseenCards(ruleset, view).map((c) => c.ops));
  return leadTieFirst(view.public) === side ? most > card.ops : most >= card.ops;
}

/**
 * Whether the rival of `side` may raise Escalation by intervening now (#910): a battleground of the current era where
 * `side` has influence, in a region Escalation has not closed. Reads only the public state.
 */
export function rivalCanRaise(pub: PublicState, side: Side): boolean {
  const has = (id: string): boolean => (pub.influence?.find((e) => e.country === id)?.[side] ?? 0) > 0;
  return (pub.map?.countries ?? []).some(
    (c) => has(c.id) && isBattleground(pub, c.id) && !isRegionClosed(pub, c.region),
  );
}

/**
 * Escalation just before the first raise of `card`'s event, when `answer` runs it, at worst: the rival may intervene
 * in a battleground in each of its spends that come first (rivalSpendsBeforeRaise), and before that, on an opening
 * pick, its opening card may have raised it (`raisedFirst`). The rival stops short of 6, which would be its own crisis.
 */
function levelBeforeRaise(pub: PublicState, side: Side, card: CardDef, raisedFirst: number): number {
  const spends = rivalCanRaise(pub, side) ? rivalSpendsBeforeRaise(card, side) : 0;
  const level = pub.escalation ?? 0;
  return spends === 0 ? level + raisedFirst : Math.min(ESCALATION_MAX - 1, level + raisedFirst + spends);
}

/** What a crisis `side` caused is expected to cost: the mean of the numbers left in its Contingency deck. */
export function expectedCrisisCost(view: PlayerView, side: Side): number {
  return crisisCost(view.public, side);
}

/** The same from the public state alone, for a state Medium has simulated. */
export function crisisCost(pub: PublicState, side: Side): number {
  const left = pub.contingency[side].left;
  return left.length === 0 ? DEFAULT_DRAW : left.reduce((a, b) => a + b, 0) / left.length;
}

/**
 * The share (0 to 1) of the cards `side` has not seen, other than its own, whose event would raise Escalation from
 * `level` to 6: the chance a card of the rival's is a trap for it.
 */
export function crisisShare(ruleset: Ruleset, view: PlayerView, side: Side, level: number): number {
  const pool = unseenCards(ruleset, view).filter((c) => c.affiliation !== side);
  if (pool.length === 0) return 0;
  return pool.filter((c) => level + escalationEffect(c).up >= ESCALATION_MAX).length / pool.length;
}

/**
 * The safety score of an answer that names `card`: a large loss when its event would raise Escalation to 6 and so
 * give `side` a crisis (counting the rival's raises that may come before it, levelBeforeRaise), or when it leaves `side` only plays that must cause one later this turn (forcedAfter);
 * otherwise a small gain when it leaves Escalation where much of what the rival has not played would make a crisis
 * for the rival, and none of `side`'s own other cards would for `side`.
 */
export function safetyScore(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  card: CardDef,
  answer: AnswerValue,
  weights: MediumWeights,
): number {
  const level = view.public.escalation;
  if (level === undefined) return 0;
  const crisis = -weights.crisis * expectedCrisisCost(view, side);
  const { up, down } = eventRuns(card, answer, side) ? escalationEffect(card) : { up: 0, down: 0 };
  // An opening pick is secret, so the rival's opening card may raise Escalation first; a played card sees the board.
  const raisedFirst =
    answer.kind === "chooseCard" && rivalMayOpenFirst(ruleset, view, side, card) ? RIVAL_OPENING_RAISE : 0;
  if (up > 0 && levelBeforeRaise(view.public, side, card, raisedFirst) + up >= ESCALATION_MAX) return crisis;
  if (forcedAfter(ruleset, view, side, card, answer)) return crisis;
  if (up === 0) return 0;
  const after = Math.max(0, level + up - down);
  const ownTrap = (view.mine?.hand ?? []).some((id) => {
    const other = ruleset.cards.find((c) => c.id === id);
    return id !== card.id && other !== undefined && after + escalationEffect(other).up >= ESCALATION_MAX;
  });
  return ownTrap ? 0 : weights.trap * crisisShare(ruleset, view, side, after);
}

/** The card plays `side` still owes this turn: plays alternate, LIO's at an even count; Hypersonics' extra one is not counted. */
export function playsLeft(pub: PublicState, side: Side): number {
  let left = 0;
  for (let made = pub.playsMade; made < 2 * pub.playsPerTurn; made++) if (made % 2 === (side === "lio" ? 0 : 1)) left++;
  return left;
}

/**
 * A card in hand as forcedCrisis sees it: `free` when it is the side's own or neutral, so it can go for its points
 * and its event never runs; `up` and `down` are its event's moves of Escalation (unseen.ts, escalationEffect).
 */
type HandCard = { free: boolean; up: number; down: number };

function handCard(ruleset: Ruleset, id: CardId, side: Side): HandCard {
  const card = ruleset.cards.find((c) => c.id === id);
  if (card === undefined) return { free: true, up: 0, down: 0 };
  return { free: card.affiliation === side || card.affiliation === "neutral", ...escalationEffect(card) };
}

/**
 * Whether `plays` of `cards` can be played one after another from Escalation `level` with no raise to 6. A free card
 * goes for its points (no change) or, when it lowers Escalation, for its event; a rival's card always runs its event,
 * so each one played moves Escalation on for the next.
 */
function canAvoid(level: number, cards: readonly HandCard[], plays: number): boolean {
  if (plays <= 0 || cards.filter((c) => c.free).length >= plays) return true;
  return cards.some((card, i) => {
    const rest = cards.filter((_, j) => j !== i);
    if (card.free && canAvoid(level, rest, plays - 1)) return true;
    if ((card.free && card.down === 0) || level + card.up >= ESCALATION_MAX) return false;
    return canAvoid(Math.max(0, level + card.up - card.down), rest, plays - 1);
  });
}

/**
 * Whether `hand` leaves `side` no way out of a crisis this turn (#910): every way of making the plays it still owes
 * raises Escalation from `pub`'s level to 6. Its own and neutral cards can go for points, whose event never runs; a
 * rival's card runs its event either way, and the rival's cards it must play add up: at 4, two +1 cards force one.
 */
export function forcedCrisis(ruleset: Ruleset, pub: PublicState, hand: readonly CardId[], side: Side): boolean {
  const level = pub.escalation;
  if (level === undefined || hand.length === 0) return false;
  const cards = hand.map((id) => handCard(ruleset, id, side));
  return !canAvoid(level, cards, Math.min(playsLeft(pub, side), hand.length));
}

/**
 * Whether `answer`, an opening pick or a play of `card`, leaves `side` a crisis it cannot avoid later this turn
 * (forcedCrisis): the card leaves the hand, its event, when it runs, moves Escalation, and a normal play is one
 * fewer owed. So a forced crisis counts when the card is played, not only when an action is picked. The rival's
 * raises that may come first stay on the track: its interventions in the event's spends (levelBeforeRaise) and, after
 * an opening pick, its opening card's intervention (RIVAL_OPENING_RAISE), when it has a battleground to intervene in.
 */
export function forcedAfter(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  card: CardDef,
  answer: AnswerValue,
): boolean {
  return forcedFrom(ruleset, view, side, card, answer, true);
}

/**
 * Whether `answer`, naming `card`, gives `side` a crisis whatever the rival does: its event raises Escalation to 6 from
 * the board as it is, or it leaves only plays that must cause one this turn (forcedFrom, with no raise of the rival's
 * counted). A crisis safetyScore sees only because the rival may raise first is not certain (#1164's tiers replay).
 */
export function certainCrisis(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  card: CardDef,
  answer: AnswerValue,
): boolean {
  const level = view.public.escalation;
  if (level === undefined) return false;
  const up = eventRuns(card, answer, side) ? escalationEffect(card).up : 0;
  return (up > 0 && level + up >= ESCALATION_MAX) || forcedFrom(ruleset, view, side, card, answer, false);
}

/** forcedAfter, counting the rival's raises that may come first only when `rivalRaises`. */
function forcedFrom(
  ruleset: Ruleset,
  view: PlayerView,
  side: Side,
  card: CardDef,
  answer: AnswerValue,
  rivalRaises: boolean,
): boolean {
  const pub = view.public;
  const level = pub.escalation;
  if (level === undefined || (answer.kind !== "chooseCard" && answer.kind !== "playCardAs")) return false;
  const { up, down } = eventRuns(card, answer, side) ? escalationEffect(card) : { up: 0, down: 0 };
  const played = answer.kind === "playCardAs" && pub.playsMade < 2 * pub.playsPerTurn ? 1 : 0;
  const hand = (view.mine?.hand ?? []).filter((id) => id !== card.id);
  // The rival's interventions in its spends before the raise stay on the track (levelBeforeRaise).
  let escalation = Math.max(0, (up > 0 && rivalRaises ? levelBeforeRaise(pub, side, card, 0) : level) + up - down);
  // Both opening cards resolve before the turn's plays, so the rival's opening intervention comes first either way.
  if (rivalRaises && answer.kind === "chooseCard" && rivalCanRaise(pub, side)) {
    escalation = Math.min(ESCALATION_MAX - 1, escalation + RIVAL_OPENING_RAISE);
  }
  const after = { ...pub, escalation, playsMade: pub.playsMade + played };
  return forcedCrisis(ruleset, after, hand, side);
}
