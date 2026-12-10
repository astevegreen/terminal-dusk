// Playing a card (docs/design/core-loop.md): for its event or its points, and the rival-card rules. A rival's card is
// played for its points and its event still happens, before or after them as its player says. turn.ts calls these
// when a play is answered, and to start each opening card's event.
import { primeCommand } from "./abilities.ts";
import { newDecision, whoseCard } from "./decisions.ts";
import { forgetCard } from "./knowledge.ts";
import { runProgram } from "./stack.ts";
import type { Budget } from "./stack.ts";
import { otherSide } from "./types.ts";
import type { AnswerValue, CardId, EngineError, GameEvent, GameState, Ruleset, Side, Step } from "./types.ts";

/**
 * Starts the event of the first card in play, with the side that picked it as its `player`. Its choices
 * go to whichever side the card names.
 */
export function startEvent(
  ruleset: Ruleset,
  state: GameState,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  const id = state.public.inPlay[0]!;
  const player = state.public.inPlayBy[0] ?? undefined;
  return runCard(ruleset, state, cardOf(ruleset, id)?.effect ?? [], id, player, { events, budget });
}

/**
 * Runs `steps` for card `id`, picked or played by `player`. When `player` plays the rival's card, the
 * program records the card's owner as `worldFor`, so its draws from that deck use the World deck.
 */
function runCard(
  ruleset: Ruleset,
  state: GameState,
  steps: Step[],
  id: CardId,
  player: Side | undefined,
  run: { events: GameEvent[]; budget: Budget },
): EngineError | null {
  const card = cardOf(ruleset, id);
  const rival = player !== undefined && whoseCard(card, player) === "rival";
  const worldFor = rival ? otherSide(player) : undefined;
  return runProgram(state, steps, run.events, run.budget, id, player, worldFor);
}

/**
 * `side` plays a card, a normal play or Hypersonics' extra play: it leaves the hand for `inPlay` at once. Your own card or a neutral card runs its
 * event or spends its points; a rival's card waits for its rivalEventOrder answer. An event records
 * `side` as its player (a rival's card always has its event); a play for points with no event records
 * nothing (null in `inPlayBy`).
 */
export function play(
  ruleset: Ruleset,
  state: GameState,
  side: Side,
  value: Extract<AnswerValue, { kind: "playCardAs" }>,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  removeFromHand(state, side, value.card);
  events.push({ kind: "cardPlayed", visibility: "public", side, card: value.card, as: value.as });
  const card = cardOf(ruleset, value.card);
  const rival = whoseCard(card, side) === "rival";
  const player = rival || value.as === "event" ? side : null;
  state.public.inPlay = [value.card];
  state.public.inPlayBy = [player];
  // Hypersonics' extra play, the only play once all the normal ones are made, is not one of them.
  if (state.public.playsMade < 2 * state.public.playsPerTurn) state.public.playsMade += 1;
  if (rival) {
    state.public.pending = [newDecision(state.meta.seq, side, "rivalEventOrder")];
    return null;
  }
  // Unified command (abilities.ts): a side's own card played for its event sets up its next play for points.
  if (value.as === "event" && whoseCard(card, side) === "own") primeCommand(state, side, events);
  const steps = value.as === "event" ? (card?.effect ?? []) : [spendPoints(side, card?.ops ?? 0, true)];
  return runCard(ruleset, state, steps, value.card, player ?? undefined, { events, budget });
}

/**
 * The rival's card in play, played by `side` for its points: its event runs before or after the points.
 * Each choice in the event goes to the side its `choose` step names, never to `side` as such. The event
 * records `side` as its player.
 */
export function playRival(
  ruleset: Ruleset,
  state: GameState,
  side: Side,
  event: "before" | "after",
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  const id = state.public.inPlay[0]!;
  const card = cardOf(ruleset, id);
  const effect = card?.effect ?? [];
  // The printed ops: the modifiers in force when this step runs change them, its own event's included.
  // Only points spent before the event may go to the tech race, whose attempt drops the event (actionMenu.ts).
  const points = spendPoints(side, card?.ops ?? 0, event === "after");
  const steps = event === "before" ? [...effect, points] : [points, ...effect];
  return runCard(ruleset, state, steps, id, side, { events, budget });
}

/**
 * A play's spendPoints step. `cardPoints` marks every card played for its points, which may collect Unified command
 * (abilities.ts); `play` marks one whose points may also make a tech race attempt.
 */
const spendPoints = (side: Side, amount: number, play: boolean): Step =>
  play
    ? { op: "spendPoints", side, amount, play: true, cardPoints: true }
    : { op: "spendPoints", side, amount, cardPoints: true };

/** `card` leaves `side`'s hand, and so the rival's knowledge (knowledge.ts). */
export function removeFromHand(state: GameState, side: Side, card: CardId): void {
  state.private[side].hand = state.private[side].hand.filter((id) => id !== card);
  forgetCard(state, side, card);
}

export const cardOf = (ruleset: Ruleset, id: CardId) => ruleset.cards.find((card) => card.id === id);
