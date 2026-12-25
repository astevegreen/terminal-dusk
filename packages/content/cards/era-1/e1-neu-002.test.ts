// e1-neu-002 Asian Financial Crisis 1997: each side, in secret, bails out South Korea (3 influence there) or keeps the
// money (1 point to use).
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-neu-002.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when both bail out: each side adds 3 in South Korea",
    yes: { lio: true, sae: true },
    story: `
      influence:lio:south-korea:+3
      influence:sae:south-korea:+3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when only LIO bails out: LIO adds 3 and SAE gets 1 point",
    yes: { lio: true, sae: false },
    story: `
      influence:lio:south-korea:+3
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when only SAE bails out: LIO gets 1 point and SAE adds 3",
    yes: { lio: false, sae: true },
    story: `
      points:lio:1
      influence:sae:south-korea:+3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when both refuse: each side gets 1 point",
    yes: { lio: false, sae: false },
    story: `
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-neu-002 is a neutral Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 3, "Asian Financial Crisis 1997"]);
});
