// e3-lio-006 Chip Chokepoint 2022: LIO brings its allies in (2 points for placing influence, and the score moves 1
// towards LIO) or goes alone (3 points to use on one action). No draw, no tag, no named country.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-006.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO brings the allies in: 2 points for placing, and the score moves 1 towards LIO",
    yes: { lio: true },
    story: `
      points:lio:2
      score:0:-1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO goes alone: 3 points to use, and the score stays",
    yes: { lio: false },
    story: `
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-lio-006: the score step that reaches LIO's end wins at once, and nothing more is played", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { lio: true } }));
  expect(told).toEqual(storyLines("points:lio:2\n score:-19:-20"));
});

it("e3-lio-006 is LIO's Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["lio", 3, "Chip Chokepoint 2022"]);
});
