// e1-neu-001 Rwandan Genocide 1994: each side, in secret, sends help or stays out. A side that helps adds 1 influence
// in Rwanda, and each of its spends is then worth 1 less this turn: 2 less for LIO with Intervention fatigue lasting,
// which Battle of Mogadishu records. The influence shows on the six-region map, where Rwanda is.
import { expect, it } from "vitest";
import { bothSidesAsked, describeCard } from "../../src/test/describeCard.ts";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-neu-001.json" with { type: "json" };

/** With Rwanda on the map: a side that helps adds its influence there first. */
const ON_THE_MAP = bothSidesAsked({
  yesYes: `
    influence:lio:rwanda:+1
    mod:lio:-1:min1
    influence:sae:rwanda:+1
    mod:sae:-1:min1
    points:sae:1
    points:lio:1
    points:sae:1
    escalation:2:1
  `,
  yesNo: `
    influence:lio:rwanda:+1
    mod:lio:-1:min1
    points:sae:2
    points:lio:1
    points:sae:2
    escalation:2:1
  `,
  noYes: `
    influence:sae:rwanda:+1
    mod:sae:-1:min1
    points:sae:1
    points:lio:2
    points:sae:1
    escalation:2:1
  `,
  noNo: `
    points:sae:2
    points:lio:2
    points:sae:2
    escalation:2:1
  `,
});

describeSixRegionCard(card, ON_THE_MAP);

/** The four pairs of answers after Battle of Mogadishu: only LIO's swing differs, 2 less in place of 1. */
const AFTER_MOGADISHU = bothSidesAsked({
  yesYes: `
    mod:lio:-2:min1
    mod:sae:-1:min1
    points:sae:1
    points:lio:1
    points:sae:1
  `,
  yesNo: `
    mod:lio:-2:min1
    points:sae:2
    points:lio:1
    points:sae:2
  `,
  noYes: `
    mod:sae:-1:min1
    points:sae:1
    points:lio:2
    points:sae:1
  `,
  noNo: `
    points:sae:2
    points:lio:2
    points:sae:2
  `,
});

describeCard(
  "e1-neu-001",
  "Rwandan Genocide 1994 after Battle of Mogadishu",
  AFTER_MOGADISHU.map((one) => ({ ...one, before: ["e1-sae-001"] })),
);

describeCard("e1-neu-001", "Rwandan Genocide 1994 played by SAE", [
  {
    it: "each side still chooses for itself",
    playedBy: "sae",
    yes: { lio: true, sae: false },
    story: `
      points:lio:2
      mod:lio:-1:min1
      points:lio:1
      points:sae:2
    `,
  },
]);

it("e1-neu-001 is a neutral Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "Rwandan Genocide 1994"]);
});
