// The turn structure (docs/design/core-loop.md). Each turn opens with both hands refilled to the hand
// size, then both sides secretly picking a card, a neutral one too. Both are revealed together and their
// events resolve, more ops first (under Quantum Computing the holder's rival picks first, face up). Then LIO and SAE take turns to play, until each has made
// `playsPerTurn` plays; a side with no card left passes the rest of its plays. After the setup's number of turns the game is over.
//
// A play uses a card for its event or its points (decisions.ts lists the uses each card allows). A
// rival's card is played for its points, and its event still happens: the player first says whether
// before or after the points. A played card stays in `inPlay` until everything it triggered is done, then
// goes to the discard pile, or out of the game if it is flagged removeAfterEvent and its event ran (putAway).
import { endTurnAbilities } from "./abilities.ts";
import { newDecision } from "./decisions.ts";
import { countCredibility, startCredibilityTurn } from "./credibility.ts";
import { startEraEvent } from "./eraEvents.ts";
import { enterEra } from "./eras.ts";
import { lowerEscalation } from "./escalation.ts";
import { refillHands } from "./refill.ts";
import { leadTieFirst } from "./leadOrder.ts";
import { endTurnModifiers } from "./modifiers.ts";
import { openingAnswer } from "./opening.ts";
import { cardOf, play, playRival, removeFromHand, startEvent } from "./play.ts";
import { leader, scoreEra } from "./scoring.ts";
import { runProgram, runStack } from "./stack.ts";
import type { Budget, Closing } from "./stack.ts";
import { extraPlayer, quantumHolder } from "./techRace.ts";
import { endTurnTriggers, fireTurnEnd } from "./triggers.ts";
import { otherSide } from "./types.ts";
import type { CardId, EngineError, GameEvent, GameState, PublicState, Ruleset, Side, Step } from "./types.ts";

/** The program each turn opens with: both sides secretly pick a card ("the both sides choose step"). */
const OPENING: Step[] = [{ op: "choose", who: "both", decision: { kind: "chooseCard" }, bind: "opening" }];

/**
 * Opens the current turn: an era entering on it is shuffled into the draw pile, both hands are refilled
 * to the hand size (refill.ts), then the era's event happens, if it has one (eraEvents.ts), and the opening picks
 * follow it (settleStep); otherwise they open now. Edits `state`, a working copy, in place.
 */
export function startTurn(ruleset: Ruleset, state: GameState, events: GameEvent[], budget: Budget): EngineError | null {
  const eraEvent = enterEra(state, events);
  refillHands(state, events);
  if (eraEvent !== undefined) return startEraEvent(ruleset, state, eraEvent, events, budget);
  return openPicks(state, events, budget);
}

/**
 * Asks for the turn's opening picks: both sides' at once, or, while a side holds Quantum Computing, its rival's first,
 * alone and off the stack (pickOpening). Edits `state` in place.
 */
function openPicks(state: GameState, events: GameEvent[], budget: Budget): EngineError | null {
  const holder = quantumHolder(state.public);
  if (holder === null) return runProgram(state, OPENING, events, budget);
  state.public.pending = [newDecision(state.meta.seq, otherSide(holder), "chooseCard")];
  return null;
}

/**
 * One side's opening pick under Quantum Computing (docs/design/tech-race.md, "The lead-card power"). The rival's
 * card leaves its hand face up for `inPlay`, where the holder sees it, and the holder picks; nothing is held
 * secretly between the two. The holder's pick then reveals both in the usual order (revealOpening).
 */
function pickOpening(
  ruleset: Ruleset,
  state: GameState,
  side: Side,
  card: CardId,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  const pub = state.public;
  const first = pub.inPlay[0];
  const firstBy = pub.inPlayBy[0];
  if (first === undefined || firstBy === null || firstBy === undefined) {
    removeFromHand(state, side, card);
    pub.inPlay = [card];
    pub.inPlayBy = [side];
    pub.pending = [newDecision(state.meta.seq, otherSide(side), "chooseCard")];
    return null;
  }
  pub.pending = [];
  const picks = { [firstBy]: first, [side]: card } as Record<Side, CardId>;
  return revealOpening(ruleset, state, picks.lio, picks.sae, events, budget, firstBy);
}

/**
 * Moves the game on once an answer has closed and the stack is empty: reveals the opening cards, or
 * makes a play, then runs on to the next decision (or the end of the game). A play of a rival's card
 * first waits for its rivalEventOrder answer. Edits `state` in place.
 */
export function afterAnswer(
  ruleset: Ruleset,
  state: GameState,
  closing: Closing,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  // Before turn 1 the opening's bid and placements move the game on (opening.ts), up to turn 1's opening picks.
  if (state.public.opening !== undefined) return openingAnswer(ruleset, state, closing, events, budget);
  const error = applyAnswer(ruleset, state, closing, events, budget);
  if (error || waitsAfter(state, closing)) return error;
  return settle(ruleset, state, events, budget);
}

/** The rules work of the answer `closing`: an opening pick, a play, or a rival's card's order. Edits `state` in place. */
function applyAnswer(
  ruleset: Ruleset,
  state: GameState,
  closing: Closing,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  if (closing.who === "both") {
    const { lio, sae } = closing.values;
    if (lio.kind !== "chooseCard" || sae.kind !== "chooseCard") return null;
    return revealOpening(ruleset, state, lio.card, sae.card, events, budget);
  }
  const { who, value } = closing;
  if (value.kind === "chooseCard") return pickOpening(ruleset, state, who, value.card, events, budget);
  if (value.kind === "playCardAs") return play(ruleset, state, who, value, events, budget);
  if (value.kind === "rivalEventOrder") return playRival(ruleset, state, who, value.event, events, budget);
  return null;
}

/**
 * Whether the game waits after the answer `closing`, rather than running on: on the stack, on Quantum Computing's
 * second opening pick, or on a rival's card's order.
 */
function waitsAfter(state: GameState, closing: Closing): boolean {
  if (state.public.stack.length > 0) return true;
  if (closing.who === "both") return false;
  if (closing.value.kind === "chooseCard") return state.public.pending.length > 0;
  return closing.value.kind === "playCardAs" && waitsForOrder(state);
}

/**
 * Both opening cards leave their hands for `inPlay`, in resolution order: more ops first, and on a
 * tie the card picked by the side leadTieFirst names, whichever side's card it is. `inPlayBy` records who picked each, so the
 * second card's event, which may start in a later call, still knows its picker. Then the first starts.
 * `shown`, under Quantum Computing, is the side whose card already left its hand (pickOpening).
 */
function revealOpening(
  ruleset: Ruleset,
  state: GameState,
  lioPick: CardId,
  saePick: CardId,
  events: GameEvent[],
  budget: Budget,
  shown?: Side,
): EngineError | null {
  if (shown !== "lio") removeFromHand(state, "lio", lioPick);
  if (shown !== "sae") removeFromHand(state, "sae", saePick);
  const ops = (id: CardId) => cardOf(ruleset, id)?.ops ?? 0;
  const lead = ops(saePick) - ops(lioPick);
  const saeFirst = lead === 0 ? leadTieFirst(state.public) === "sae" : lead > 0;
  state.public.inPlay = saeFirst ? [saePick, lioPick] : [lioPick, saePick];
  state.public.inPlayBy = saeFirst ? ["sae", "lio"] : ["lio", "sae"];
  const [firstCard, secondCard] = state.public.inPlay as [CardId, CardId];
  const [firstBy, secondBy] = state.public.inPlayBy as [Side, Side];
  events.push({
    kind: "openingRevealed",
    visibility: "public",
    picks: [
      { card: firstCard, by: firstBy },
      { card: secondCard, by: secondBy },
    ],
  });
  return startEvent(ruleset, state, events, budget);
}

/**
 * Runs the game on while nothing waits on the stack. An era's event that has finished opens the turn's opening picks.
 * The first card in play has finished its event (and any reactions to it), so it leaves play (putAway) and the next
 * card's event starts. With no card in play, the next side plays, or passes with no card in hand. Once both have made all their plays, the side holding Hypersonics may make one more
 * (offerExtraPlay); then the turnEnd hook fires, and when its reactions have finished, the turn ends.
 */
function settle(ruleset: Ruleset, state: GameState, events: GameEvent[], budget: Budget): EngineError | null {
  const pub = state.public;
  while (pub.stack.length === 0 && pub.status.kind === "active") {
    const next = settleStep(ruleset, state, events, budget);
    if (next !== null) return next === "waits" ? null : next;
  }
  return null;
}

/** One step of settle: an error, "waits" when a decision is now pending off the stack, or null to run on. */
function settleStep(
  ruleset: Ruleset,
  state: GameState,
  events: GameEvent[],
  budget: Budget,
): EngineError | "waits" | null {
  const pub = state.public;
  if (pub.eraEvent !== undefined) {
    delete pub.eraEvent;
    return openPicks(state, events, budget) ?? waitsOffStack(pub);
  }
  const finished = pub.inPlay.shift();
  const player = pub.inPlayBy.shift();
  if (finished !== undefined) {
    putAway(ruleset, state, finished, player ?? null);
    return pub.inPlay.length > 0 ? startEvent(ruleset, state, events, budget) : null;
  }
  if (pub.playsMade < 2 * pub.playsPerTurn) {
    const side: Side = pub.playsMade % 2 === 0 ? "lio" : "sae";
    // A side with no card left passes this play (owner, 7 Nov 2026). No card returns to a hand before the next
    // refill, so it passes the rest of its plays this turn, one as each comes round. The game log shows each pass.
    if (state.private[side].hand.length === 0) {
      pub.playsMade += 1;
      events.push({ kind: "playPassed", visibility: "public", side });
      return null;
    }
    pub.pending = [newDecision(state.meta.seq, side, "playCardAs")];
    return "waits";
  }
  if (!pub.turnEndFired) {
    if (offerExtraPlay(state)) return "waits";
    fireTurnEnd(state, events);
    return runStack(state, events, budget);
  }
  return endTurn(ruleset, state, events, budget) ?? waitsOffStack(pub);
}

/** "waits" when a decision is pending: under Quantum Computing a turn opens on one pick, which waits off the stack. */
const waitsOffStack = (pub: PublicState): "waits" | null => (pub.pending.length > 0 ? "waits" : null);

/**
 * Offers Hypersonics' extra play to the side holding it, if any (techRace.ts, extraPlayer), recording it as offered
 * so it comes once a turn. True when it is offered.
 */
function offerExtraPlay(state: GameState): boolean {
  const side = extraPlayer(state);
  if (side === null) return false;
  state.public.techRace!.extraPlay = side;
  state.public.pending = [newDecision(state.meta.seq, side, "extraPlay")];
  return true;
}

/**
 * Where a finished card goes. A card flagged removeAfterEvent whose event ran leaves the game for `removed`
 * (owner, 21 Oct): played for its event, an opening pick, or a rival's card played for its points, whose event
 * still runs. `player`, from `inPlayBy`, is null only for a play for points with no event (play, below); such
 * a play, and every unflagged card, goes to the discard pile.
 */
function putAway(ruleset: Ruleset, state: GameState, card: CardId, player: Side | null): void {
  const leaves = player !== null && cardOf(ruleset, card)?.flags?.removeAfterEvent === true;
  (leaves ? state.public.removed : state.public.discard).push(card);
}

/**
 * The turn ends: the triggers and modifiers lasting until then end first, then Credibility is counted (credibility.ts;
 * a gap may end the game on a track end, in a game with Credibility), then Escalation falls by 1 (the last
 * turn's too, in a game with a map) and the next turn's Credibility record starts there, then at an era's last turn the regions score (scoring.ts), which may end the
 * game on a track end. Then the next turn opens, or after the last turn the game is over: the side the score track
 * leans towards wins, or nobody when it is even or the map has no scoring.
 */
function endTurn(ruleset: Ruleset, state: GameState, events: GameEvent[], budget: Budget): EngineError | null {
  const pub = state.public;
  endTurnTriggers(state, events);
  endTurnModifiers(state, events);
  if (countCredibility(state, events)) return null;
  lowerEscalation(state, 1, events);
  startCredibilityTurn(state);
  scoreEra(state, events);
  if (pub.status.kind === "over") return null;
  if (pub.turn >= pub.turns) {
    pub.pending = [];
    pub.status = { kind: "over", winner: leader(pub), reason: "turnLimitReached" };
    return null;
  }
  pub.turn += 1;
  pub.playsMade = 0;
  pub.turnEndFired = false;
  if (pub.techRace !== undefined) {
    pub.techRace.attempted = [];
    delete pub.techRace.extraPlay;
  }
  endTurnAbilities(pub);
  return startTurn(ruleset, state, events, budget);
}

/** True while a rival's card is in play and its player has yet to say when its event happens. */
const waitsForOrder = (state: GameState): boolean => state.public.pending.some((d) => d.kind === "rivalEventOrder");
