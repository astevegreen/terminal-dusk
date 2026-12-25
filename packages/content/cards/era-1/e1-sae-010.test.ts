// e1-sae-010 Hainan Island Incident 2001: LIO says sorry (the score moves 1 towards SAE) or does not (SAE gets 2 points
// for placing influence in East and South Asia at the end of the turn). It reads no tag and takes no influence away.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeCard, storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-010.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO says yes: the score moves 1 towards SAE and nothing comes at the turn's end",
    yes: { lio: true },
    story: `
      points:lio:2
      score:0:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO says no: SAE gets 2 points at the end of the turn and the score stays",
    yes: { lio: false },
    story: `
      points:lio:2
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:2
      escalation:2:1
    `,
  },
]);

describeCard("e1-sae-010", "Hainan Island Incident 2001 played by LIO", [
  {
    it: "for points, saying yes: the score still moves towards SAE",
    map: true,
    rival: "points",
    yes: { lio: true },
    story: `
      score:0:1
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-sae-010 reaching SAE's end of the track wins at once", () => {
  const told = atScore(19, () => playOnSixRegionMap(card, { yes: { lio: true } }));
  expect(told).toEqual(storyLines("points:lio:2\n score:19:20"));
});

it("e1-sae-010 is SAE's Ops 1 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 1, "Hainan Island Incident 2001"]);
});
