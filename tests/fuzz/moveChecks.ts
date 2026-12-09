// A move on the board is the answer of the side that makes it (#616): the online log relies on this to tell a
// stand-in's moves from the other events of its step. pointsSpent is left out: a card's event gives it without an
// answer. A cardsDiscarded names its hand's owner in `side` and who it belongs to in `by`: the discard a discardCards
// answer makes (the first one of its step; the program running on may discard again, at random, for its player) has
// `by` the answering side, which tells a forced discard (the rival's hand) apart from its owner's own.
import type { Answer, GameEvent } from "@terminal-dusk/engine";

/** Throws when a step of `answer` has a played card, placement, intervention, realignment or tech race try that is not its own. */
export function checkOwnMoves(answer: Answer, events: readonly GameEvent[]): void {
  let picked = false;
  for (const event of events) {
    switch (event.kind) {
      case "cardPlayed":
      case "influencePlaced":
      case "intervened":
      case "realigned":
      case "techRaceAttempted":
        if (!("decisionId" in answer)) throw new Error(`${event.kind} came from a system answer`);
        if (event.side !== answer.side) {
          throw new Error(`${event.kind} is ${event.side}'s move, but the answer was ${answer.side}'s`);
        }
        break;
      case "cardsDiscarded":
        if (!picked && "decisionId" in answer && answer.value.kind === "discardCards" && event.by !== answer.side) {
          throw new Error(`cardsDiscarded is ${event.by}'s discard, but the picking answer was ${answer.side}'s`);
        }
        picked = true;
    }
  }
}
