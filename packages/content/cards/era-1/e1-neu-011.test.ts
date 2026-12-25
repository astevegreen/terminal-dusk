// e1-neu-011 Embassy Bombings 1998: each side gains in Afghanistan, Escalation rises, and the bombings are lasting.
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-neu-011.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "adds 1 for each side in Afghanistan, raises Escalation by 1 and records the lasting tag",
    story: `
      influence:lio:afghanistan:+1
      influence:sae:afghanistan:+1
      escalation:2:3
      lasting:Embassy Bombings
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

it("e1-neu-011 is a neutral Ops 1 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 1, "Embassy Bombings 1998"]);
});
