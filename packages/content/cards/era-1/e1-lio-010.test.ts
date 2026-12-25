// e1-lio-010 Arrest of Aldrich Ames: LIO sees SAE's hand at once, and places its 2 points at the end of the turn.
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-lio-010", "Arrest of Aldrich Ames 1994", [
  {
    it: "shows SAE's hand now and gives LIO 2 points at the end of the turn",
    story: `
      reveal:sae
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:lio:2
    `,
  },
  {
    it: "when SAE plays it for points, LIO still gets both",
    rival: "points",
    story: `
      reveal:sae
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:lio:2
    `,
  },
]);

it("e1-lio-010 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-lio-010")?.text.name).toBe("Arrest of Aldrich Ames 1994");
});
