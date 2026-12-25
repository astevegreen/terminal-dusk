// e1-lio-006 Desert Storm Coalition 1991: LIO gains in Saudi Arabia and Iraq and Escalation rises; only when LIO plays
// it are SAE's spends worth 1 less this turn. It reads no tag, takes no influence away and leaves the score alone.
import { expect, it } from "vitest";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import { describeCard } from "../../src/test/describeCard.ts";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-lio-006.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO plays it: LIO adds 2 in Saudi Arabia and 1 in Iraq, and SAE's spends are worth 1 less",
    story: `
      influence:lio:saudi-arabia:+2
      influence:lio:iraq:+1
      escalation:2:3
      mod:sae:-1:min1
      points:sae:1
      points:lio:2
      points:sae:1
      escalation:3:2
    `,
  },
  {
    it: "when SAE plays it for points: the same influence and Escalation, and no spend is worth less",
    saePlaysForPoints: true,
    story: `
      points:lio:2
      influence:lio:saudi-arabia:+2
      influence:lio:iraq:+1
      escalation:2:3
      points:sae:3
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

describeCard("e1-lio-006", "Desert Storm Coalition 1991 as SAE's lead card", [
  {
    it: "no spend is worth less, and without the countries on the map nothing is placed",
    map: true,
    rival: "opening",
    story: `
      escalation:2:3
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

describeOnceOnly("e1-lio-006", "Desert Storm Coalition 1991");

it("e1-lio-006 is LIO's Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["lio", 3, "Desert Storm Coalition 1991"]);
});
