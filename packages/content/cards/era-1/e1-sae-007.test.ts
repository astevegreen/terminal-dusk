// e1-sae-007 Taiwan Strait Crisis 1996: Escalation rises first, then LIO sends the carriers (SAE gets 2 points) or
// gives ground in Taiwan (LIO loses 1 there and SAE adds 3).
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-007.json" with { type: "json" };

const holds = (lio: number) => [{ country: "taiwan", lio, sae: 0 }];

describeSixRegionCard(card, [
  {
    it: "when LIO says yes: SAE gets 2 points to use on one action",
    board: holds(2),
    yes: { lio: true },
    story: `
      points:lio:2
      escalation:2:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "when LIO says no: LIO loses 1 in Taiwan and SAE adds 3 there",
    board: holds(2),
    yes: { lio: false },
    story: `
      points:lio:2
      escalation:2:3
      influence:lio:taiwan:-1
      influence:sae:taiwan:+3
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "when LIO says no with nothing in Taiwan, it loses nothing and SAE still adds 3",
    yes: { lio: false },
    story: `
      points:lio:2
      escalation:2:3
      influence:sae:taiwan:+3
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

it("e1-sae-007 is SAE's Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 3, "Taiwan Strait Crisis 1996"]);
});
