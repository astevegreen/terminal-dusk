import { describe, expect, it } from "vitest";
import * as entry from "./index.ts";
import { byCodeUnit } from "./test/sort.ts";

describe("@terminal-dusk/engine entry point", () => {
  it("exports exactly the public functions, SIDES and DECKS (types aside)", () => {
    expect(Object.keys(entry).toSorted(byCodeUnit)).toEqual([
      "DECKS",
      "ENGINE_VERSION",
      "SIDES",
      "apply",
      "closedRegions",
      "controller",
      "createGame",
      "credibilityRequired",
      "eventsFor",
      "hiddenPart",
      "insideSpendLimit",
      "interveneTargets",
      "interventionPreview",
      "isBattleground",
      "isRegionClosed",
      "leadTieFirst",
      "legalAnswers",
      "modifiedOps",
      "pendingFor",
      "placementCost",
      "pointsBonus",
      "pointsParts",
      "reconstruct",
      "regionStanding",
      "seedHash",
      "standings",
      "techRaceCost",
      "techStepPowers",
      "verifyGame",
      "viewFor",
    ]);
  });
});
