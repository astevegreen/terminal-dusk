// e2-sae-008 Pink Tide 2005: SAE adds 2 influence in Venezuela, 1 in Brazil and 1 in Cuba; at the end of the turn LIO
// gets 1 point that only places influence, in the Americas.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-008.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: the influence at once, and LIO's 1 point at the end of the turn",
    story: `
      points:lio:2
      influence:sae:venezuela:+2
      influence:sae:brazil:+1
      influence:sae:cuba:+1
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:lio:1
      escalation:2:1
    `,
  },
]);

it("e2-sae-008: LIO's point is refused outside the Americas, though it could otherwise go there", () => {
  const board = [
    { country: "mexico", lio: 1, sae: 0 },
    { country: "poland", lio: 1, sae: 0 },
  ];
  const poland = { kind: "placeInfluence", country: "poland" } as const;
  const [open] = offersOnSixRegionMap(withoutSpendLimits(card), { board });
  expect(open!.accepts(poland)).toBe(true);
  const [limited] = offersOnSixRegionMap(card, { board });
  expect(limited!.side).toBe("lio");
  expect(limited!.accepts(poland)).toBe(false);
  expect(limited!.accepts({ kind: "placeInfluence", country: "mexico" })).toBe(true);
});
