// e1-neu-007 First Crew on the ISS: one test for each way its effect can play out.
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-neu-007", "First Crew on the ISS 2000", [
  {
    it: "plays out as its text says",
    story: `
      mod:both:+1
      points:sae:3
      points:lio:3
      points:sae:3
    `,
  },
]);

it("e1-neu-007 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-neu-007")?.text.name).toBe("First Crew on the ISS 2000");
});
