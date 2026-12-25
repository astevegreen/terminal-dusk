// e1-neu-008 Kyoto Protocol: each side commits (3 points to place at the end of the turn) or refuses (3 points to
// use now).
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { bothSidesAsked, describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-neu-008", "Kyoto Protocol 1997", [
  ...bothSidesAsked({
    yesYes: `
    triggerSet:turnEnd
    triggerSet:turnEnd
    points:sae:2
    points:lio:2
    points:sae:2
    triggerFired:turnEnd
    triggerFired:turnEnd
    points:lio:3
    points:sae:3
  `,
    yesNo: `
    triggerSet:turnEnd
    points:sae:3
    points:sae:2
    points:lio:2
    points:sae:2
    triggerFired:turnEnd
    points:lio:3
  `,
    noYes: `
    points:lio:3
    triggerSet:turnEnd
    points:sae:2
    points:lio:2
    points:sae:2
    triggerFired:turnEnd
    points:sae:3
  `,
    noNo: `
    points:lio:3
    points:sae:3
    points:sae:2
    points:lio:2
    points:sae:2
  `,
  }),
  {
    it: "when SAE plays it, each side still chooses for itself",
    playedBy: "sae",
    yes: { lio: false, sae: true },
    story: `
      points:lio:2
      points:lio:3
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:3
    `,
  },
]);

it("e1-neu-008 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-neu-008")?.text.name).toBe("Kyoto Protocol 1997");
});
