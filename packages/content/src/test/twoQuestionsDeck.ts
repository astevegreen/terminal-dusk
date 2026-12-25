// The frozen first deck with one made-up card that asks each side its own question (#1106, P1), in the form of the
// approved AI Compute Race (docs/design/cards/overhaul-era-3.md) before any shipped card has that form; the card is
// twoQuestionsCard.json. A second made-up card asks both sides one shared question, with each side's own lines, as
// Natanz Revealed will (sharedQuestionCard.json). The module exports the names src/firstDeck.ts exports, so a test can
// put it in that one's place, as with frozenDeck.ts. Never import src/firstDeck.ts here: the swap would loop. No
// shipped file imports this.
import type { Ruleset, CardId } from "@terminal-dusk/engine";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../era1.ts";
import * as frozen from "./frozenDeck.ts";
import sharedRaw from "./sharedQuestionCard.json" with { type: "json" };
import raw from "./twoQuestionsCard.json" with { type: "json" };

export * from "./frozenDeck.ts";

export const TWO_QUESTIONS_CARD = cardSchema.parse(raw);
export const SHARED_QUESTION_CARD = cardSchema.parse(sharedRaw);
const MADE_UP = [TWO_QUESTIONS_CARD, SHARED_QUESTION_CARD];

export const FIRST_DECK_CARDS = [...frozen.FIRST_DECK_CARDS, ...MADE_UP];
export const ERA_1_CARDS = [...frozen.ERA_1_CARDS, ...MADE_UP];
export const FIRST_DECK_RULESET: Ruleset = { id: "first-deck", cards: FIRST_DECK_CARDS.map(cardDef) };
export const cardName = (id: CardId): string => MADE_UP.find((c) => c.id === id)?.text.name ?? frozen.cardName(id);
