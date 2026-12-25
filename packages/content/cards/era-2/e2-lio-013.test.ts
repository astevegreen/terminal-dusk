// e2-lio-013 India-US Nuclear Deal 2008: LIO adds 3 in India and gets 3 points on one action in East and South Asia,
// then SAE builds reactors for Pakistan, or adds influence in India and lets Escalation drop.
import { describe, expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-013.json" with { type: "json" };

const OPENING = `
  influence:lio:india:+3
  points:lio:3
`;

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: SAE adds 2 in Pakistan",
    yes: { sae: true },
    story: `${OPENING}
      influence:sae:pakistan:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no: SAE adds 2 in India and Escalation drops by 1",
    yes: { sae: false },
    story: `${OPENING}
      influence:sae:india:+2
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when SAE plays it for points, LIO's event happens first",
    saePlaysForPoints: true,
    yes: { sae: true },
    story: `
      points:lio:2
      ${OPENING}
      influence:sae:pakistan:+2
      points:sae:3
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describe("e2-lio-013: the 3 points are for one action in East and South Asia", () => {
  // SAE holds a country LIO reaches inside the region (Pakistan) and one outside it (Lebanon).
  const board = [
    { country: "pakistan", lio: 0, sae: 1 },
    { country: "lebanon", lio: 1, sae: 1 },
  ];
  const outside = { kind: "chooseAction", action: "intervene", country: "lebanon" } as const;

  it("an intervention or a placement outside the region is refused", () => {
    const offers = offersOnSixRegionMap(card, { board, yes: { sae: true } });
    const [action, placement] = offers;
    expect(action!.answers).toContain("intervene pakistan");
    expect(action!.accepts(outside)).toBe(false);
    expect(placement!.answers).toContain("pakistan");
    expect(placement!.accepts({ kind: "placeInfluence", country: "lebanon" })).toBe(false);
  });

  it("without the limit, the same spend could intervene or place in Lebanon", () => {
    const [open, placing] = offersOnSixRegionMap(withoutSpendLimits(card), { board, yes: { sae: true } });
    expect(open!.accepts(outside)).toBe(true);
    expect(placing!.accepts({ kind: "placeInfluence", country: "lebanon" })).toBe(true);
  });
});
