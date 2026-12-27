// The first deck's ruleset id covers the setups in FIRST_DECK_SETUPS (rulesetId.ts). The configs here are put
// together in code, so this checks that each shipped game starts from exactly those parts: a number changed anywhere
// else would change the game and keep the id.
import { ERA_1_CARDS } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import {
  FIRST_DECK_SETUPS,
  era1FreeConfig,
  firstDeckConfig,
  scenario2025To2027Config,
  sixRegionMapConfig,
} from "./firstDeck.ts";
import { sixRegionMap } from "./homeData.ts";

const [base, free, future, map] = FIRST_DECK_SETUPS;
/** What every game adds by itself: empty hands and the Era 1 cards, whose order the id covers with the cards. */
const START = { hands: { lio: [], sae: [] }, deck: ERA_1_CARDS.map((card) => card.id) };

describe("the setups the ruleset id covers", () => {
  it("are all the base game, the short game and the 2025-2027 game start from", () => {
    expect(firstDeckConfig().setup).toEqual({ ...START, ...base });
    expect(sixRegionMapConfig().setup).toEqual({ ...START, ...base, map });
    expect(era1FreeConfig().setup).toEqual({ ...START, ...free });
    expect(scenario2025To2027Config().setup).toEqual({ ...START, ...future, map });
    expect(sixRegionMap()).toEqual(map);
  });
});
