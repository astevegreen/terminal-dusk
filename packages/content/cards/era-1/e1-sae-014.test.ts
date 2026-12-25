// e1-sae-014 Korean Nuclear Crisis 1994: SAE gains in North Korea, then LIO makes a deal (1 more there, and a calmer
// world) or refuses (LIO loses 1 in Japan, SAE gains in South Korea, Escalation rises and the crisis is lasting).
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-014.json" with { type: "json" };

const holds = (lio: number) => [{ country: "japan", lio, sae: 0 }];

describeSixRegionCard(card, [
  {
    it: "when LIO says yes: SAE adds 1 more in North Korea and Escalation drops by 1",
    board: holds(2),
    yes: { lio: true },
    story: `
      points:lio:2
      influence:sae:north-korea:+1
      influence:sae:north-korea:+1
      escalation:2:1
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when LIO says no: LIO loses 1 in Japan, SAE adds 1 in South Korea and the crisis is lasting",
    board: holds(2),
    yes: { lio: false },
    story: `
      points:lio:2
      influence:sae:north-korea:+1
      influence:lio:japan:-1
      influence:sae:south-korea:+1
      escalation:2:3
      lasting:Korean Crisis
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "when LIO says no with nothing in Japan, it loses nothing and the card goes on",
    yes: { lio: false },
    story: `
      points:lio:2
      influence:sae:north-korea:+1
      influence:sae:south-korea:+1
      escalation:2:3
      lasting:Korean Crisis
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

it("e1-sae-014 is SAE's Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 2, "Korean Nuclear Crisis 1994"]);
});
