// Where the game screen (GameScreen.tsx) puts the waiting decision's choices: on the card in play, opened with them
// (#775), or on the cards lifted from the hand strip. Moved out of GameScreen.tsx as it is, to keep that file short.
import type { CardId, Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";

/** The decisions that follow a card's play and go on it while it is in play (#775), and those that ask for
 *  countries, for which it folds to its tab so the map is clear. */
const ABOUT_THE_PLAY: ReadonlySet<Decision["kind"]> = new Set(["rivalEventOrder", "chooseAction"]);
export const ASKS_COUNTRIES: ReadonlySet<Decision["kind"]> = new Set(["placeInfluence", "realign"]);

/** The card in play this screen shows open: the front of the public inPlay list (the card resolving), while a
 *  decision about its play, or a placing or realignment that follows, waits for this screen. */
export function playedCardOf(frame: Frame, waiting: Decision | null): CardId | undefined {
  if (waiting === null || !(ABOUT_THE_PLAY.has(waiting.kind) || ASKS_COUNTRIES.has(waiting.kind))) return undefined;
  return frame.view.public.inPlay[0];
}

/** The decisions whose choices go on cards lifted from the hand; a card opened at any other time shows Close. */
export function asksForHandCards(waiting: Decision | null): boolean {
  if (waiting === null) return false;
  if (waiting.kind === "discardCards") return !("from" in waiting.options) || waiting.options.from === "hand";
  return waiting.kind === "playCardAs" || waiting.kind === "extraPlay" || waiting.kind === "chooseCard";
}
