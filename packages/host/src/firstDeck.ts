// The first deck as a game the app can start: the ruleset, a match config, and card names and rules text.
// The app may not import content (docs/architecture.md), so this is the route from the real cards to the screens.
// There is no separate deal: both hands start empty and every Era 1 card starts in the draw pile, which the engine
// shuffles with the match seed. The turn 1 refill then deals each side its first hand (docs/design/core-loop.md,
// "Refilling hands").
import {
  ERA_1_CARDS,
  ERA_EVENTS,
  FIRST_DECK_CARDS,
  FIRST_DECK_RULESET,
  ERA_1_FREE_SCENARIO,
  FIRST_DECK_SCENARIO,
  SCENARIO_2025_2027,
  cardName,
  scenarioSetup,
  sideQuestions,
} from "@terminal-dusk/content/first-deck";
import { SIX_REGION_MAP_SCENARIO, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import type { CardId, Ruleset, Setup, Side } from "@terminal-dusk/engine";
import { firstDeckEraName, firstDeckEraTitle, sixRegionMap } from "./homeData.ts";
import { rulesetIdOf } from "./rulesetId.ts";
import type { MatchConfig } from "./types.ts";

export { firstDeckEraName, firstDeckEraTitle };
export { firstDeckEraCardsOf, firstDeckShownEra } from "./homeData.ts";

const ERA_1 = firstDeckEraTitle("era-1");
const ERA_2 = firstDeckEraTitle("era-2");
const ERA_3 = firstDeckEraTitle("era-3");

export { ERA_1_SHORT_BUTTON } from "./homeData.ts";
export const FIRST_DECK_NOTE = `First deck, the base game: 10 turns. ${ERA_1} starts, ${ERA_2} joins on turn 4, ${ERA_3} on turn 6`;
export const ERA_1_SHORT_NOTE = `A short game: ${firstDeckEraName("era-1")} only, 3 turns`;
export const SCENARIO_2025_2027_NOTE = `The 1991 to 2027 game: 11 turns, the future cards join on turns 10 and 11, ${ERA_3} scores once at the end of 2027`;
/** "Play against the AI" (the first deck on the six-region map) is the base game to a player: the same note (#912). */
export const SIX_REGION_MAP_NOTE = FIRST_DECK_NOTE;

/** What the shipped games start from, for the ruleset id: the three games' numbers, and the map they are played on. */
export const FIRST_DECK_SETUPS = [
  scenarioSetup(FIRST_DECK_SCENARIO),
  scenarioSetup(ERA_1_FREE_SCENARIO),
  scenarioSetup(SCENARIO_2025_2027),
  sixRegionMap(),
];
/**
 * The first deck's rules, as the app and the server play them. The id changes by itself when a card's effect, a setup
 * or the engine's play changes, and never for words alone (rulesetId.ts).
 */
export const firstDeckRuleset: Ruleset = {
  ...FIRST_DECK_RULESET,
  id: rulesetIdOf(FIRST_DECK_RULESET, FIRST_DECK_SETUPS),
};
export { cardName as firstDeckCardName };

/** What has words of its own in the first deck: its cards and the eras' events (#1106), each found by its id. */
const WORDED = [...FIRST_DECK_CARDS, ...ERA_EVENTS];

/**
 * The eras' events as a screen reads them (#1106): the app's list of events. The words are the player text, or the
 * rules text for an event without one.
 */
export const firstDeckEraEvents = ERA_EVENTS.map(({ id, era, text }) => ({
  id,
  era,
  name: text.name,
  text: text.playerText ?? text.rules,
  history: text.history,
}));

const ASKS = "chooses: ";
const SIDE_QUESTIONS = new Map(
  FIRST_DECK_CARDS.flatMap((card) => {
    const questions = sideQuestions(card.text.rules);
    return questions === undefined ? [] : [[card.id, questions] as const];
  }),
);
/** The question in a card's rules text: after "chooses: ", up to and including the first "?"; both of a card's two. */
function questionIn(rules: string): string | undefined {
  const both = sideQuestions(rules);
  if (both !== undefined) return `LIO: ${both.lio} SAE: ${both.sae}`;
  const start = rules.indexOf(ASKS);
  if (start < 0) return undefined;
  const end = rules.indexOf("?", start);
  return end < 0 ? undefined : rules.slice(start + ASKS.length, end + 1);
}
const QUESTIONS = new Map<CardId, string | undefined>(WORDED.map((card) => [card.id, questionIn(card.text.rules)]));

/**
 * The yes/no question a first-deck card asks `side`, taken from its rules text (docs/design/cards/deck-plan.md: "the
 * question is the rules text"): a card that asks both sides a question each (#1106) gives `side` its own, and both
 * with no side; any other card asks either side the same. Undefined for a card that asks nothing or an unknown id.
 * Display data only.
 */
export const firstDeckCardQuestion = (id: CardId, side?: Side): string | undefined =>
  (side === undefined ? undefined : SIDE_QUESTIONS.get(id)?.[side]) ?? QUESTIONS.get(id);

/** Every first-deck card that asks a yes/no question, in the deck's order. Display data, for the app's tests (#776). */
export const firstDeckQuestionCards: readonly CardId[] = FIRST_DECK_CARDS.filter(
  (card) => questionIn(card.text.rules) !== undefined,
).map((card) => card.id);

const RULES = new Map<CardId, string>(WORDED.map((card) => [card.id, card.text.rules]));

/** A first-deck card's rules text as its card file has it, shown under its name; undefined for an unknown id. */
export const firstDeckCardRules = (id: CardId): string | undefined => RULES.get(id);

const PLAYER_TEXTS = new Map<CardId, string>(
  WORDED.flatMap((card) => (card.text.playerText === undefined ? [] : [[card.id, card.text.playerText] as const])),
);

/**
 * A first-deck card's short player text (#917), shown on its face in place of the rules text, which stays one tap
 * away (#918); undefined for a card with none or an unknown id. Display data only.
 */
export const firstDeckCardPlayerText = (id: CardId): string | undefined => PLAYER_TEXTS.get(id);

const ANSWERS = new Map<CardId, { yes: string; no: string }>(
  WORDED.flatMap((card) => (card.text.answers === undefined ? [] : [[card.id, card.text.answers] as const])),
);

const SIDE_ANSWERS = new Map(
  FIRST_DECK_CARDS.flatMap((card) =>
    card.text.sideAnswers === undefined ? [] : [[card.id, card.text.sideAnswers] as const],
  ),
);

/**
 * A first-deck card's own Yes and No labels for `side` (#821): that side's own where the card has them (a question
 * each, or one shared question whose answers differ by side, #1106), else the card's one pair; with {side} (who answers) and {rival} in them for the app to fill.
 * Undefined for a card with none. Display data only.
 */
export const firstDeckCardAnswers = (id: CardId, side: Side): { yes: string; no: string } | undefined =>
  SIDE_ANSWERS.get(id)?.[side] ?? ANSWERS.get(id);

const ART = new Map<CardId, string>(WORDED.map((card) => [card.id, card.text.art]));

/** A first-deck card's art name as its card file has it, such as "art/e1-lio-001"; undefined for an unknown id.
 *  Display data only: the app shows the picture when a file of that name exists (#775). */
export const firstDeckCardArt = (id: CardId): string | undefined => ART.get(id);

/** Every object inside `value` (a card's effect as plain JSON), at any depth, triggers and branches included. */
const objectsIn = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(objectsIn);
  if (value === null || typeof value !== "object") return [];
  const object = value as Record<string, unknown>;
  return [object, ...Object.values(object).flatMap(objectsIn)];
};

const MARKER_CARDS = new Map<string, CardId>(
  WORDED.flatMap((card) =>
    objectsIn(card.effect)
      .filter((step) => step.op === "marker" && step.lasting === true && typeof step.label === "string")
      .map((step) => [step.label as string, card.id] as const),
  ),
);

/** The first-deck card whose effect sets the lasting marker `label` (each is set by one card, #920); undefined for
 *  a label no card sets. Display data only: a lasting marker's chip opens this card. */
export const firstDeckMarkerCard = (label: string): CardId | undefined => MARKER_CARDS.get(label);

/** A fresh copy of a scenario's map, starting influence included, through content's scenarioSetup. */
function mapOf(scenario: typeof TEST_MAP_SCENARIO): NonNullable<Setup["map"]> {
  const { map } = scenarioSetup(scenario);
  if (map === undefined) throw new Error(`the ${scenario.id} scenario has no map`);
  return map;
}

/**
 * A fresh copy of R14's test map, starting influence included: TEST_MAP_SCENARIO through content's scenarioSetup.
 * Test data, not the game's map; the developer test mode plays on it. The first-deck config below has no map.
 */
export const firstDeckTestMap = (): NonNullable<Setup["map"]> => mapOf(TEST_MAP_SCENARIO);

/** The match config for the first deck: the base game's numbers, empty hands and the Era 1 draw pile. */
export function firstDeckConfig(): MatchConfig {
  return {
    matchId: "first-deck",
    players: { lio: "player-lio", sae: "player-sae" },
    setup: {
      hands: { lio: [], sae: [] },
      deck: ERA_1_CARDS.map((c) => c.id),
      ...scenarioSetup(FIRST_DECK_SCENARIO),
    },
  };
}

/**
 * The short game, The Thaw (L12, #575; docs/design/eras.md): the Era 1 draw pile and its scenario's numbers, so 3
 * turns with no later era entering. Everything else is the first deck's. "Free" in these names is history: until 27 Dec
 * 2026 it was the only game a free player had. The match id and the save key keep it, so saved games still load.
 */
export function era1FreeConfig(): MatchConfig {
  return {
    matchId: "era-1-free",
    players: { lio: "player-lio", sae: "player-sae" },
    setup: {
      hands: { lio: [], sae: [] },
      deck: ERA_1_CARDS.map((c) => c.id),
      ...scenarioSetup(ERA_1_FREE_SCENARIO),
    },
  };
}

/**
 * The first deck on the six-region map (A14, #439): firstDeckConfig with only the map taken from the six-region
 * scenario. Turns, plays, hand size and eras stay the first deck's, because that scenario has no eras.
 */
export function sixRegionMapConfig(): MatchConfig {
  const config = firstDeckConfig();
  return { ...config, matchId: "six-region-map", setup: { ...config.setup, map: sixRegionMap() } };
}

/**
 * The six-region game with another number of plays a turn and nothing else changed, as the balance tool's `--plays`
 * does: the owner's Test mode playtest of 3 plays (#940, docs/proposals/plays-per-turn.md). The engine's setup check
 * still refuses a hand too small for a lead card and that many plays. Every scenario keeps its own number.
 */
export function sixRegionMapPlaysConfig(playsPerTurn: number): MatchConfig {
  const config = sixRegionMapConfig();
  return { ...config, matchId: `six-region-map-${playsPerTurn}-plays`, setup: { ...config.setup, playsPerTurn } };
}

/**
 * The owner's test game (#1106, answer 6): the six-region game with another hand size and number of plays a turn, and
 * nothing else changed; only Test mode starts it. Every scenario keeps its own numbers.
 */
export function sixRegionMapHandsConfig(handSize: number, playsPerTurn: number): MatchConfig {
  const config = sixRegionMapConfig();
  const matchId = `six-region-map-hand-${handSize}-${playsPerTurn}-plays`;
  return { ...config, matchId, setup: { ...config.setup, handSize, playsPerTurn } };
}

/**
 * Whether the map's "future" battleground list is Era 3's, in any order, and so is the older future cards'
 * "future-early" list where the map has one (#1106); false when the "future" or Era 3 list is missing.
 */
export function futureBattlegroundsMatchEra3(map: NonNullable<Setup["map"]>): boolean {
  const list = (era: string) =>
    map.battlegrounds
      .find((b) => b.era === era)
      ?.countries.toSorted()
      .join();
  const era3 = list("era-3");
  const early = list("future-early");
  return era3 !== undefined && list("future") === era3 && (early === undefined || early === era3);
}

/**
 * The optional 2025-2027 game (#601; docs/design/eras.md): the scenario's 11 turns and eras, with the future cards
 * entering on turns 10 and 11 and extending Era 3, on the six-region map as the base game is played (or on `map`, which the
 * balance tool gives with its own numbers). Era 3 scores once, at the end of turn 11, from the map's "future"
 * battleground list, so a map whose list is not Era 3's is refused.
 */
export function scenario2025To2027Config(map = mapOf(SIX_REGION_MAP_SCENARIO)): MatchConfig {
  if (!futureBattlegroundsMatchEra3(map)) throw new Error("the map's future battlegrounds must be Era 3's");
  return {
    matchId: "2025-2027",
    players: { lio: "player-lio", sae: "player-sae" },
    setup: {
      hands: { lio: [], sae: [] },
      deck: ERA_1_CARDS.map((c) => c.id),
      ...scenarioSetup(SCENARIO_2025_2027),
      map,
    },
  };
}

// The engine's pure helper for which regions Escalation has closed, for the app's Escalation display (A15): the engine's
// own comment says the app may call it on a view's public part, and the app's boundary check lets it import the host.
export { closedRegions, credibilityRequired } from "@terminal-dusk/engine";
// Likewise the countries a side may intervene in now, and the intervention points it still owes this turn, for the
// warning before its last card (27 Dec 2026 playtest, number 9).
export { interveneTargets } from "@terminal-dusk/engine";
export { credibilityOwed } from "./tutorial/liveBoard.ts";
// Likewise which countries are battlegrounds in the current era, for the drawn map's markers (L2, #465).
export { isBattleground } from "@terminal-dusk/engine";
// Likewise each side's level and points in a region if it scored now, for the map's standings chips (L8, #488).
export { regionStanding } from "@terminal-dusk/engine";
