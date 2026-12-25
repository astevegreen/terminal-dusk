// e1-lio-011 Dot-com Boom: only SAE's later plays this turn pay LIO; lead cards and LIO's own plays don't.
import { expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "../../src/firstDeckRules.ts";
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-lio-011", "Dot-com Boom 1995", [
  {
    it: "pays LIO 1 after each later SAE play, and nothing after LIO's own play",
    story: `
      triggerSet:cardPlayed
      points:sae:2
      triggerFired:cardPlayed
      points:lio:1
      points:lio:2
      points:sae:2
      triggerFired:cardPlayed
      points:lio:1
    `,
  },
  {
    it: "when SAE plays it for points, SAE's play of this card itself pays nothing",
    rival: "points",
    story: `
      triggerSet:cardPlayed
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:cardPlayed
      points:lio:1
    `,
  },
  {
    it: "when SAE leads with it, the lead cards pay nothing and both of SAE's plays do",
    rival: "opening",
    story: `
      triggerSet:cardPlayed
      points:lio:2
      points:sae:2
      triggerFired:cardPlayed
      points:lio:1
      points:lio:2
      points:sae:2
      triggerFired:cardPlayed
      points:lio:1
    `,
  },
]);

it("e1-lio-011 is named with its year, as the approved spec does", () => {
  expect(FIRST_DECK_CARDS.find((card) => card.id === "e1-lio-011")?.text.name).toBe("Dot-com Boom 1995");
});
