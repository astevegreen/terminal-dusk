// What the home screen needs from the game before any game starts: the six-region map and the short game's button. It
// imports no cards, so the first page load does not carry them (#1031); firstDeck.ts re-exports both for the rest.
import {
  ERA_CARDS_OF,
  ERA_NAMES,
  ERA_TITLES,
  SIX_REGION_MAP_SCENARIO,
  scenarioSetup,
} from "@terminal-dusk/content/home";
import type { EraId, Setup } from "@terminal-dusk/engine";

const lookUp = (names: Readonly<Record<EraId, string>>, era: EraId): string =>
  Object.hasOwn(names, era) ? (names[era] ?? era) : era;
/** An era's shown name, such as "The Shock (Era 2, 2001–2008)"; an id with no name comes back as it is. */
export const firstDeckEraName = (era: EraId): string => lookUp(ERA_NAMES, era);
/** The same without the years, such as "The Shock (Era 2)", for where there is no room for them. */
export const firstDeckEraTitle = (era: EraId): string => lookUp(ERA_TITLES, era);

/**
 * The era whose cards the entry `era` brings, where that is another one (#1106): the older future cards' entry brings
 * "future" cards while the game is still in Era 3's years. Undefined for every other era.
 */
export const firstDeckEraCardsOf = (era: EraId): EraId | undefined =>
  Object.hasOwn(ERA_CARDS_OF, era) ? ERA_CARDS_OF[era] : undefined;

/** The era that the cards of entry `era` are shown under: on their face and in the Codex (#1106). */
export const firstDeckShownEra = (era: EraId): EraId => firstDeckEraCardsOf(era) ?? era;

/** The home screen's button for the short game (L12): Era 1 alone. Every other game is as free (owner, 27 Dec 2026). */
export const ERA_1_SHORT_BUTTON = `Play a short game: ${firstDeckEraTitle("era-1")}`;

/** A fresh copy of the six-region map the scenario sets up, starting influence included. */
export function sixRegionMap(): NonNullable<Setup["map"]> {
  const { map } = scenarioSetup(SIX_REGION_MAP_SCENARIO);
  if (map === undefined) throw new Error(`the ${SIX_REGION_MAP_SCENARIO.id} scenario has no map`);
  return map;
}
