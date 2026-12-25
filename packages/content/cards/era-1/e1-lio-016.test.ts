// e1-lio-016 Cuba's Special Period 1993: SAE keeps Havana afloat (each of its spends is worth 1 less this turn) or
// lets its position in Cuba shrink.
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-lio-016.json" with { type: "json" };

const holds = (sae: number) => [{ country: "cuba", lio: 0, sae }];

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: each of SAE's spends this turn is worth 1 less",
    board: holds(2),
    yes: { sae: true },
    story: `
      influence:lio:cuba:+1
      mod:sae:-1:min1
      points:sae:1
      points:lio:2
      points:sae:1
      escalation:2:1
    `,
  },
  {
    it: "when SAE says yes, a spend of 1 point stays 1: the reduction never goes below 1",
    board: holds(2),
    yes: { sae: true },
    saeOps: 1,
    story: `
      influence:lio:cuba:+1
      mod:sae:-1:min1
      points:sae:1
      points:lio:2
      points:sae:1
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no: SAE loses 1 in Cuba and LIO adds 1 more",
    board: holds(2),
    yes: { sae: false },
    story: `
      influence:lio:cuba:+1
      influence:sae:cuba:-1
      influence:lio:cuba:+1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no with nothing in Cuba, only LIO's influence moves",
    yes: { sae: false },
    story: `
      influence:lio:cuba:+1
      influence:lio:cuba:+1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE plays it for points and says yes, those points are already worth 1 less",
    saePlaysForPoints: true,
    yes: { sae: true },
    story: `
      points:lio:2
      influence:lio:cuba:+1
      mod:sae:-1:min1
      points:sae:1
      points:lio:2
      points:sae:1
      escalation:2:1
    `,
  },
]);

it("e1-lio-016 is LIO's Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["lio", 2, "Cuba's Special Period 1993"]);
});
