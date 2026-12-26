// e3-sae-009 BRICS 2009: SAE chooses whether to bring South Africa in. Yes: SAE adds 3 influence in South Africa.
// No: SAE adds 2 influence in Brazil and 1 in India.
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-009.json" with { type: "json" };

const FIFTH = "influence:sae:south-africa:+3";
const FOUR = `
  influence:sae:brazil:+2
  influence:sae:india:+1
`;

/** SAE plays it, after LIO's first play. */
const summit = (answered: string) => `
  points:lio:2
  ${answered}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** LIO plays it for points: SAE is still the one asked. */
const ledByLio = (answered: string) => `
  ${answered}
  points:lio:2
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when SAE brings South Africa in: 3 there", yes: { sae: true }, story: summit(FIFTH) },
  { it: "when SAE does not: 2 in Brazil and 1 in India", yes: { sae: false }, story: summit(FOUR) },
  {
    it: "when LIO plays it for points, SAE still chooses: yes",
    lioPlaysForPoints: true,
    yes: { sae: true },
    story: ledByLio(FIFTH),
  },
  {
    it: "when LIO plays it for points, SAE still chooses: no",
    lioPlaysForPoints: true,
    yes: { sae: false },
    story: ledByLio(FOUR),
  },
]);

it("e3-sae-009 is an SAE Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 2, "BRICS 2009"]);
});
