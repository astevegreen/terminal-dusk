// e2-neu-007 Kosovo Declares Independence 2008: SAE gets 1 point, then LIO chooses whether to recognise it. Yes: LIO
// gets 2 points, SAE adds 2 influence in Serbia, and the precedent is set, lasting. No: LIO adds 1 influence in Serbia
// and gets 1 point for placing influence, and no precedent is set. The influence shows on the six-region map.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-neu-007.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO recognises it: LIO's 2 points, SAE's 2 influence in Serbia, and the precedent is set",
    yes: { lio: true },
    story: `
      points:sae:1
      points:lio:2
      influence:sae:serbia:+2
      lasting:precedent set
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO does not: 1 influence in Serbia and 1 point for placing, and no precedent",
    yes: { lio: false },
    story: `
      points:sae:1
      influence:lio:serbia:+1
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e2-neu-007: the point LIO gets for saying no only places influence", () => {
  // With SAE in Mexico, a free point could intervene there; this one can only place.
  const board = [{ country: "mexico", lio: 0, sae: 1 }];
  const lios = (file: unknown) =>
    offersOnSixRegionMap(file, { board, yes: { lio: false } })
      .filter((offer) => offer.side === "lio")
      .flatMap((offer) => offer.answers);
  expect(lios(withoutSpendLimits(card))).toContain("intervene mexico");
  expect(lios(card)).not.toContain("intervene mexico");
  expect(lios(card)).toContain("canada");
});
