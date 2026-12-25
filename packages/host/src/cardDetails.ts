// What a card's face says about it besides its text (#1106): its era, its history note and its badges. Display data
// only, read from the card's own file, so a rewritten card gets the right badges by itself.
import { FIRST_DECK_CARDS } from "@terminal-dusk/content/first-deck";
import type { CardId, EraId } from "@terminal-dusk/engine";
import { firstDeckEraTitle, firstDeckShownEra } from "./homeData.ts";

/** A badge on a card's face. */
export type CardBadge = "Once only" | "Escalation up" | "Escalation down" | "Lasting";

export type CardDetails = { era: string; history: string; badges: readonly CardBadge[] };

/** What the details are read from: a card file's era, effect, history note and flags. */
type Source = {
  era: EraId;
  effect: unknown;
  text: { history: string };
  flags?: { removeAfterEvent?: boolean | undefined } | undefined;
};

/** Every object inside `value` (a card's effect as plain JSON), at any depth, triggers and branches included. */
function stepsIn(value: unknown): Record<string, unknown>[] {
  if (value === null || typeof value !== "object") return [];
  const inside = Object.values(value).flatMap(stepsIn);
  return Array.isArray(value) ? inside : [value as Record<string, unknown>, ...inside];
}

export function cardDetailsOf({ era, effect, text, flags }: Source): CardDetails {
  const steps = stepsIn(effect);
  const moves = steps.filter((step) => step.op === "escalate").map((step) => Number(step.by));
  const shown: [CardBadge, boolean][] = [
    ["Once only", flags?.removeAfterEvent === true],
    ["Escalation up", moves.some((by) => by > 0)],
    ["Escalation down", moves.some((by) => by < 0)],
    ["Lasting", steps.some((step) => step.op === "marker" && step.lasting === true)],
  ];
  return {
    era: firstDeckEraTitle(firstDeckShownEra(era)),
    history: text.history,
    badges: shown.filter(([, has]) => has).map(([badge]) => badge),
  };
}

const DETAILS = new Map<CardId, CardDetails>(FIRST_DECK_CARDS.map((card) => [card.id, cardDetailsOf(card)]));

/** A first-deck card's details; undefined for an unknown id. */
export const firstDeckCardDetails = (id: CardId): CardDetails | undefined => DETAILS.get(id);
