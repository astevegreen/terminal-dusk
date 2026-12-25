// e1-sae-003 Golden Shield 1998: SAE gets 2 points, then LIO sells the equipment (LIO gets 2 points, and SAE gets 3
// points for placing influence at the end of the turn) or does not (nothing more). It reads no tag.
import { expect, it } from "vitest";
import { describeCard } from "../../src/test/describeCard.ts";
import card from "./e1-sae-003.json" with { type: "json" };

describeCard("e1-sae-003", "Golden Shield 1998", [
  {
    it: "when LIO sells: SAE gets 2, LIO gets 2, and SAE gets 3 at the end of the turn",
    yes: { lio: true },
    story: `
      points:lio:2
      points:sae:2
      points:lio:2
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:3
    `,
  },
  {
    it: "when LIO does not sell: SAE gets 2 and nothing more happens",
    yes: { lio: false },
    story: `
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO plays it for points and sells: SAE still gets its 2 first and its 3 at the end",
    rival: "points",
    yes: { lio: true },
    story: `
      points:sae:2
      points:lio:2
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:3
    `,
  },
]);

it("e1-sae-003 is SAE's Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 2, "Golden Shield 1998"]);
});
