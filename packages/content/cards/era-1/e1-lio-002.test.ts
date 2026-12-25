// e1-lio-002 Budapest Memorandum: ground in Ukraine and Kazakhstan, then SAE honours the assurances (a point, and a
// calmer world) or breaks them (LIO loses 1 in Ukraine).
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-lio-002.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: LIO gains, SAE gets 1 point and Escalation drops by 1",
    yes: { sae: true },
    story: `
      influence:lio:ukraine:+2
      influence:lio:kazakhstan:+1
      points:sae:1
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when SAE says no: LIO loses 1 in Ukraine and Hollow assurance is lasting",
    yes: { sae: false },
    story: `
      influence:lio:ukraine:+2
      influence:lio:kazakhstan:+1
      lasting:hollow assurance
      influence:lio:ukraine:-1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-lio-002 is named with its year, as the approved spec does", () => {
  expect(card.text.name).toBe("Budapest Memorandum 1994");
});
