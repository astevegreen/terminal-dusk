// e3-lio-010 AUKUS 2021: LIO adds 2 influence in Australia and loses 1 in France; at the end of the turn LIO gets 2
// points that only place influence, in East and South Asia.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-010.json" with { type: "json" };

/** The story, with what happens to France's influence. */
const pact = (france: string) => `
  influence:lio:australia:+2
  ${france}
  triggerSet:turnEnd
  points:sae:2
  points:lio:2
  points:sae:2
  triggerFired:turnEnd
  points:lio:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when LIO has influence in France: it loses 1, and the 2 points come at the end of the turn",
    board: [{ country: "france", lio: 2, sae: 0 }],
    story: pact("influence:lio:france:-1"),
  },
  { it: "when LIO has none in France: it loses nothing there", story: pact("") },
]);

it("e3-lio-010: the 2 points are refused outside East and South Asia, though they could otherwise go there", () => {
  const board = [{ country: "poland", lio: 1, sae: 0 }];
  const poland = { kind: "placeInfluence", country: "poland" } as const;
  const [open] = offersOnSixRegionMap(withoutSpendLimits(card), { board });
  expect(open!.accepts(poland)).toBe(true);
  const offers = offersOnSixRegionMap(card, { board });
  expect(offers.map((offer) => offer.side)).toEqual(["lio", "lio"]); // One placement for each of the 2 points.
  expect(offers[0]!.accepts(poland)).toBe(false);
  expect(offers[0]!.accepts({ kind: "placeInfluence", country: "australia" })).toBe(true);
  expect(offers[0]!.accepts({ kind: "chooseAction", action: "place" })).toBe(false); // Only placing: no action menu.
});
