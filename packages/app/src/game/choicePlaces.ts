// Where the game screen (GameScreen.tsx) puts the waiting decision's choices: on the card in play, opened with them
// (#775), or on the cards lifted from the hand strip. Moved out of GameScreen.tsx as it is, to keep that file short.
import type { CardId, Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { askingCard } from "../promptTypes.ts";

/** The decisions that follow a card's play and go on it while it is in play (#775), and those that ask for
 *  countries, for which it folds to its tab so the map is clear. */
const ABOUT_THE_PLAY: ReadonlySet<Decision["kind"]> = new Set(["rivalEventOrder", "chooseAction"]);
export const ASKS_COUNTRIES: ReadonlySet<Decision["kind"]> = new Set(["placeInfluence", "realign"]);

/**
 * The card this screen shows open for the waiting decision about a play, or a placing or realignment that follows:
 * the card whose program asks it (the stack's top program), which is the front of the public inPlay list (the card
 * resolving) except for a spend a trigger gives, such as Golden Shield's points at the turn's end, which is the card that set up the
 * trigger, not the rival's card just played (#1094). Before any program runs (the order question), the card in play.
 */
export function playedCardOf(frame: Frame, waiting: Decision | null): CardId | undefined {
  if (waiting === null || !(ABOUT_THE_PLAY.has(waiting.kind) || ASKS_COUNTRIES.has(waiting.kind))) return undefined;
  const pub = frame.view.public;
  // A trigger's spend can wait with nothing in play (the rival's card already gone): its setup card still holds it.
  // An era's event is no card in play (#1106).
  const card = askingCard(pub.stack) ?? pub.inPlay[0];
  return card === pub.eraEvent ? undefined : card;
}

/** The decisions whose choices go on cards lifted from the hand; a card opened at any other time shows Close. */
export function asksForHandCards(waiting: Decision | null): boolean {
  if (waiting === null) return false;
  if (waiting.kind === "discardCards") return !("from" in waiting.options) || waiting.options.from === "hand";
  return waiting.kind === "playCardAs" || waiting.kind === "extraPlay" || waiting.kind === "chooseCard";
}
