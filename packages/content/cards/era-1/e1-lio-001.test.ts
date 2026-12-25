// e1-lio-001 Maastricht Treaty: one test for each way its effect can play out, and it is once-only.
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-lio-001", "Maastricht Treaty 1992", [
  {
    it: "plays out as its text says",
    story: `
      lasting:union founded
      points:lio:1
      mod:lio:+1
      points:sae:2
      points:lio:3
      points:sae:2
    `,
  },
]);

describeOnceOnly("e1-lio-001", "Maastricht Treaty 1992");

it("e1-lio-001 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-lio-001")?.text.name).toBe("Maastricht Treaty 1992");
});
