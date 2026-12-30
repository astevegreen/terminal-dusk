// The words the log's lines are built from (eventPresentation.ts): decks, hooks, markers, modifiers and lists of cards.
import { SIDES } from "@terminal-dusk/engine";
import type { DeckId, GameEvent, HookId, ModifierSpec, Side, VarValue } from "@terminal-dusk/engine";
import { SIDE_NAME } from "./displayText.ts";
import type { GameNames } from "./displayText.ts";

/** "1 point", "3 points". */
export const pointsText = (points: number): string => `${points} point${points === 1 ? "" : "s"}`;

/** When a trigger's hook happens, in words. */
export const HOOK_TEXT: Record<HookId, string> = {
  cardPlayed: "whenever a card is played this turn",
  turnEnd: "at the end of this turn",
};

/** A marker's value as text: both sides' answers read "LIO yes, SAE no", in SIDES order. */
export const shown = (value: VarValue): string =>
  typeof value === "object"
    ? SIDES.map((side) => `${SIDE_NAME[side]} ${value[side] ? "yes" : "no"}`).join(", ")
    : String(value);

/** A Contingency deck in words: "the LIO Contingency deck", or "the World deck". */
export const deckText = (deck: DeckId): string =>
  deck === "world" ? "the World deck" : `the ${SIDE_NAME[deck]} Contingency deck`;

/**
 * Why a draw came from the World deck when its card named a side's deck, or null for any other draw: the other side
 * played that side's card, and a rival's card's draws from its owner's deck use the World deck (#923).
 */
export function worldDrawReason(event: Extract<GameEvent, { kind: "contingencyDrawn" }>): string | null {
  const owner = event.insteadOf;
  if (owner === undefined) return null;
  const player = SIDES.find((side) => side !== owner)!;
  return `because ${SIDE_NAME[player]} played ${SIDE_NAME[owner]}'s card`;
}

/** A deck at the start of a sentence, a side's deck by its owner: "SAE's Contingency deck". */
export const ownedDeckText = (deck: DeckId): string =>
  deck === "world" ? "The World deck" : SIDE_NAME[deck] + "'s Contingency deck";

/** The bid winner's choice of order (#1097), in words: "LIO chose to place second: SAE places first." */
export const chosenOrder = (event: { side: Side; first: Side }): string =>
  `${SIDE_NAME[event.side]} chose to place ${event.first === event.side ? "first" : "second"}: ` +
  `${SIDE_NAME[event.first]} places first.`;

/** Cards by name, in order, or "no cards". */
export const cardList = (cards: string[], names: GameNames): string => cards.map(names.card).join(", ") || "no cards";

/** A modifier in the cards' own words (#921), such as "each spend by either side is worth 1 less (never below 1)". */
export function modifierText(mod: ModifierSpec): string {
  const who = mod.side === "both" ? "either side" : SIDE_NAME[mod.side];
  const change = `${Math.abs(mod.add)} ${mod.add > 0 ? "more" : "less"}`;
  const floor = mod.min === undefined ? "" : ` (never below ${mod.min})`;
  return `each spend by ${who} is worth ${change}${floor}`;
}
