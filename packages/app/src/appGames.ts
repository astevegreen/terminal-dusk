// The games against the AI the app ships: what each home screen button opens. Which of them a player gets depends on
// what they own; App's playerGames decides that (#686). Test mode and the tutorial build their own.
import {
  FIRST_DECK_NOTE,
  ERA_1_FREE_NOTE,
  SCENARIO_2025_2027_NOTE,
  SIX_REGION_MAP_NOTE,
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  era1FreeConfig,
  scenario2025To2027Config,
  firstDeckConfig,
  firstDeckRuleset,
  sixRegionMapConfig,
  sixRegionMapHandsConfig,
  sixRegionMapPlaysConfig,
} from "@terminal-dusk/host/first-deck";
import { createLocalMatch } from "./transport/localMatch.ts";
import type { SavedGameKey } from "./vsAi/savedGame.ts";
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";

/** The game against the AI: the real first deck. */
const firstDeckGame: VsAiGame = {
  ruleset: firstDeckRuleset,
  makeMatch: (seed, clock) => createLocalMatch(firstDeckRuleset, firstDeckConfig(), seed, clock),
  cardName: firstDeckCardName,
  cardQuestion: firstDeckCardQuestion,
  cardRules: firstDeckCardRules,
  cardAffiliation: (id) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation,
  note: FIRST_DECK_NOTE,
};

/** `firstDeckGame` with another match config and the note above the side picker; a game the home menu opens names its
 *  `saveKey`, so an unfinished one is kept on the device for Continue game. */
function withConfig(config: () => ReturnType<typeof firstDeckConfig>, note: string, saveKey?: SavedGameKey): VsAiGame {
  return {
    ...firstDeckGame,
    makeMatch: (seed, clock) => createLocalMatch(firstDeckRuleset, config(), seed, clock),
    note,
    ...(saveKey ? { saveKey } : {}),
  };
}

/**
 * The free game on the six-region map (#686, #767): the free game's button, and every button against the AI for a free
 * player. It is the free game's own config, so it ends where the free game ends, with only the map taken from the
 * six-region game, as the tutorial's config does (host's tutorial/config.ts).
 */
function era1FreeMapConfig(): ReturnType<typeof era1FreeConfig> {
  const free = era1FreeConfig();
  const { map } = sixRegionMapConfig().setup;
  if (map === undefined) throw new Error("the six-region config has no map");
  return { ...free, setup: { ...free.setup, map } };
}

export const appGames = {
  /** The first deck with no map: the names and rules text watching and online play show, and the tests. An online
   *  game's setup, the six-region map with it, comes from the server (#768). */
  game: firstDeckGame,
  /** "Play against the AI": the first deck on the six-region map (A14, #439): the same cards, only the map is added. */
  mapGame: withConfig(sixRegionMapConfig, SIX_REGION_MAP_NOTE, "mapGame"),
  /** The free game with no map (L12, #575): Era 1's cards only, 3 turns. No button opens it (#767). */
  freeGame: withConfig(era1FreeConfig, ERA_1_FREE_NOTE),
  freeMapGame: withConfig(era1FreeMapConfig, ERA_1_FREE_NOTE, "freeMapGame"),
  /** The optional 2025-2027 game (#601): the whole first deck plus the future cards on turns 10 and 11, on the six-region map. */
  futureGame: withConfig(scenario2025To2027Config, SCENARIO_2025_2027_NOTE, "futureGame"),
  /** The owner's playtest (#940): the base game on the six-region map at 3 plays a turn. Only Test mode opens it. */
  testPlaysGame: withConfig(() => sixRegionMapPlaysConfig(3), `Playtest, 3 plays a turn. ${SIX_REGION_MAP_NOTE}`),
  /** The owner's test game (#1106): hands of 6, a lead card and 3 plays. Only Test mode opens it, never saved. */
  testHandsGame: withConfig(
    () => sixRegionMapHandsConfig(6, 3),
    `Test: hands of 6, 3 plays a turn. ${SIX_REGION_MAP_NOTE}`,
  ),
};
