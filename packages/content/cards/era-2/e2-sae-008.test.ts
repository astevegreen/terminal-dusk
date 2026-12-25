// e2-sae-008 Pink Tide 2005: SAE adds 2 influence in Venezuela, 1 in Brazil and 1 in Cuba; at the end of the turn LIO
// gets 1 point that only places influence, in the Americas.
import { expect, it } from "vitest";
import { atCardPoints, describeBoardCard, without } from "../../src/test/boardCard.ts";
import card from "./e2-sae-008.json" with { type: "json" };

describeBoardCard(card, [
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
  const options = {
    board: [
      { country: "mexico", lio: 1, sae: 0 },
      { country: "poland", lio: 1, sae: 0 },
    ],
  };
  const poland = { kind: "placeInfluence", country: "poland" } as const;
  expect(atCardPoints(without(card, "in"), "lio", options).takes(poland)).toBe(true);
  const limited = atCardPoints(card, "lio", options);
  expect(limited.takes(poland)).toBe(false);
  expect(limited.takes({ kind: "placeInfluence", country: "mexico" })).toBe(true);
});
