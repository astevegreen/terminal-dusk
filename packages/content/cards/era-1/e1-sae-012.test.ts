// e1-sae-012 Shock Therapy Backlash: LIO's bet on the reformers, decided by a draw from LIO's deck.
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-sae-012", "Shock Therapy Backlash 1993", [
  {
    it: "when LIO says no, SAE gets 2 points",
    yes: { lio: false },
    story: `
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO says yes and draws 4, SAE gets 1 point",
    yes: { lio: true },
    draw: 4,
    story: `
      points:lio:2
      draw:lio:4
      points:sae:1
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO says yes and draws 3, SAE gets 3 points",
    yes: { lio: true },
    draw: 3,
    story: `
      points:lio:2
      draw:lio:3
      points:sae:3
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "with Resilient institutions, when SAE plays it, LIO's 1 stands",
    resilient: true,
    yes: { lio: true },
    draws: [1, 4],
    story: `
      points:lio:2
      draw:lio:1
      points:sae:3
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "with Resilient institutions, when LIO plays it for points, LIO's 1 is redrawn",
    resilient: true,
    rival: "points",
    yes: { lio: true },
    draws: [1, 4],
    story: `
      draw:lio:1
      redraw:lio
      draw:lio:4
      points:sae:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
]);

it("e1-sae-012 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-sae-012")?.text.name).toBe("Shock Therapy Backlash 1993");
});
