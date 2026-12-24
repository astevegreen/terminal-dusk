// e1-sae-005 The Hanssen Leak: one test for each way its effect can play out.
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-sae-005", "The Hanssen Leak 2001", [
  {
    it: "when SAE draws 2",
    draw: 2,
    story: `
      points:lio:2
      points:sae:2
      reveal:lio
      draw:sae:2
      points:lio:1
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE draws 3",
    draw: 3,
    story: `
      points:lio:2
      points:sae:2
      reveal:lio
      draw:sae:3
      points:lio:2
      points:sae:2
    `,
  },
]);

it("e1-sae-005 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-sae-005")?.text.name).toBe("The Hanssen Leak 2001");
});
