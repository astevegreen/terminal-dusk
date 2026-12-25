// e2-lio-007 Big Bang Enlargement 2004: LIO adds 3 in Estonia, then gets 3 points (4 after Maastricht Treaty set
// union founded) that only place influence, in Poland, Belarus and Ukraine.
import { describe, expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-007.json" with { type: "json" };

/** LIO's play with `points` to place; `fall` is Escalation's drop at the turn's end. */
const story = (points: number, fall = "2:1") => `
  influence:lio:estonia:+3
  points:lio:${points}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:${fall}
`;

describeSixRegionCard(card, [
  { it: "with no union founded: 3 points", story: story(3) },
  { it: "after Maastricht Treaty set union founded: 4 points", before: ["e1-lio-001"], story: story(4, "1:0") },
  {
    it: "when SAE plays it for points: LIO still gets its 3",
    saePlaysForPoints: true,
    story: `
      points:lio:2
      influence:lio:estonia:+3
      points:lio:3
      points:sae:4
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describe("e2-lio-007: the points place influence in Poland, Belarus and Ukraine only", () => {
  // LIO reaches Germany, Estonia, Belarus and Ukraine from Poland, and SAE holds a country LIO could intervene in.
  const board = [
    { country: "poland", lio: 1, sae: 0 },
    { country: "germany", lio: 0, sae: 1 },
  ];
  const germany = { kind: "placeInfluence", country: "germany" } as const;
  const intervention = { kind: "chooseAction", action: "intervene", country: "germany" } as const;

  it("every point is placed in one of the three, as often in one country as LIO likes", () => {
    const offers = offersOnSixRegionMap(card, { board });
    expect(offers.map((offer) => offer.answers)).toEqual([1, 2, 3].map(() => ["belarus", "ukraine", "poland"]));
    expect(offers[0]!.accepts(germany)).toBe(false);
    expect(offers[0]!.accepts(intervention)).toBe(false);
  });

  it("without the limit, the same spend could intervene in Germany or place influence there", () => {
    const [open, placing] = offersOnSixRegionMap(withoutSpendLimits(card), { board });
    expect(open!.answers).toEqual(expect.arrayContaining(["place", "intervene germany"]));
    expect(open!.accepts(intervention)).toBe(true);
    expect(placing!.accepts(germany)).toBe(true);
  });
});
