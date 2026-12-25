// e3-neu-002 COVID-19 2020: both sides secretly share their vaccines (2 points for placing influence) or keep them (3
// points to use on one action). A side that shares alone also moves the score 1 towards itself. No draw and no swing.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { bothSidesAsked, storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-002.json" with { type: "json" };

describeSixRegionCard(
  card,
  bothSidesAsked({
    yesYes: `
      points:lio:2
      points:sae:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    yesNo: `
      points:lio:2
      score:0:-1
      points:sae:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noYes: `
      points:lio:3
      points:sae:2
      score:0:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noNo: `
      points:lio:3
      points:sae:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  }),
);

it("e3-neu-002: LIO alone sharing a step from its end wins at once, before SAE's 3 points", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { lio: true, sae: false } }));
  expect(told).toEqual(storyLines("points:lio:2\n score:-19:-20"));
});

it("e3-neu-002: no draw is left", () => {
  expect(JSON.stringify(card.effect)).not.toContain("drawContingency");
});

it("e3-neu-002 is a neutral Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 3, "COVID-19 2020"]);
});
