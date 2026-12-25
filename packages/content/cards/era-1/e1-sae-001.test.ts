// e1-sae-001 Battle of Mogadishu 1993: SAE adds 1 influence in Somalia, LIO's spends are worth 1 less (never below 1)
// for the rest of the turn, and Intervention fatigue is recorded as a lasting tag.
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-001.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: the tag is recorded, SAE adds 1 in Somalia and each LIO spend is worth 1 less",
    story: `
      points:lio:2
      lasting:intervention fatigue
      influence:sae:somalia:+1
      mod:lio:-1:min1
      points:lio:1
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-sae-001 is SAE's Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 2, "Battle of Mogadishu 1993"]);
});
