// e2-lio-006 Libya Disarms 2003: LIO adds 1 in Libya and gets 1 point to use, then SAE shows its hand or gives LIO 1
// point that only places influence.
import { describe, expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-006.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: LIO sees SAE's hand",
    yes: { sae: true },
    story: `
      influence:lio:libya:+1
      points:lio:1
      reveal:sae
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no: LIO gets 1 point for placing influence",
    yes: { sae: false },
    story: `
      influence:lio:libya:+1
      points:lio:1
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE plays it for points, LIO's event happens first",
    saePlaysForPoints: true,
    yes: { sae: true },
    story: `
      points:lio:2
      influence:lio:libya:+1
      points:lio:1
      reveal:sae
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describe("e2-lio-006: the second point only places influence", () => {
  // SAE holds a country LIO reaches from Libya, so an intervention is possible.
  const board = [{ country: "israel", lio: 0, sae: 1 }];
  const intervention = { kind: "chooseAction", action: "intervene", country: "israel" } as const;
  const offers = (file: unknown) => offersOnSixRegionMap(file, { board, yes: { sae: false } });

  it("the first may intervene there, the second may only place", () => {
    const [first, , second, ...rest] = offers(card);
    expect(first!.accepts(intervention)).toBe(true);
    expect(second!.answers).toContain("israel");
    expect(second!.accepts(intervention)).toBe(false);
    expect(rest).toEqual([]);
  });

  it("without the limit, the second could intervene too", () => {
    const [, , second] = offers(withoutSpendLimits(card));
    expect(second!.accepts(intervention)).toBe(true);
  });
});
