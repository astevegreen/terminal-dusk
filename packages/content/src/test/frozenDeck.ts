// The first deck as it was on 24 December 2026 (main 9c838100, after the card overhaul's batch 2), for tests that play one known game (#1106): the cards
// and the three games' scenarios, frozen in frozenDeck.json, under the names src/firstDeck.ts exports, so a test can
// put this module in that one's place. A card change then moves none of those games. Never copy a new card into the
// JSON: a test about the shipped cards plays the shipped deck. Change it only when the card or scenario schema does.
// The map is not frozen: it comes from its own live file.
import type { CardId, Ruleset } from "@terminal-dusk/engine";
import { cardSchema } from "../../schema/card.ts";
import type { EraEvent } from "../../schema/eraEvent.ts";
import { scenarioSchema } from "../../schema/scenario.ts";
import { cardDef } from "../era1.ts";
import raw from "./frozenDeck.json" with { type: "json" };

export { cardDef };
export type { Card } from "../era1.ts";
export { ERA_CARDS_OF, ERA_NAMES, ERA_TITLES } from "../eraNames.ts";
export { scenarioSetup } from "../scenario.ts";
export { sideQuestions } from "../../schema/sideQuestions.ts";

/** The frozen deck has no era event: September 11 was still one of its cards. */
export const ERA_EVENTS: readonly EraEvent[] = [];

export const FIRST_DECK_CARDS = raw.cards.map((card) => cardSchema.parse(card));
const ofEra = (era: string) => FIRST_DECK_CARDS.filter((card) => card.era === era);
export const ERA_1_CARDS = ofEra("era-1");
export const ERA_2_CARDS = ofEra("era-2");
export const ERA_3_CARDS = ofEra("era-3");
export const FUTURE_CARDS = ofEra("future");

export const FIRST_DECK_RULESET: Ruleset = { id: "first-deck", cards: FIRST_DECK_CARDS.map(cardDef) };

const NAMES = new Map<CardId, string>(FIRST_DECK_CARDS.map((card) => [card.id, card.text.name]));
export const cardName = (id: CardId): string => NAMES.get(id) ?? id;

export const FIRST_DECK_SCENARIO = scenarioSchema.parse(raw.scenarios.baseGame);
export const ERA_1_FREE_SCENARIO = scenarioSchema.parse(raw.scenarios.era1Free);
export const SCENARIO_2025_2027 = scenarioSchema.parse(raw.scenarios.to2027);
