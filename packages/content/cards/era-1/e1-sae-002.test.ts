// e1-sae-002 Handover of Hong Kong 1997: the tag, the score moves 1 towards SAE whoever plays it, and SAE gets 3 points
// (2 when LIO plays it). It sets "one country, two systems" and reads no tag.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import { describeCard, storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-002.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: the tag, 1 step towards SAE and 3 points",
    story: `
      points:lio:2
      lasting:one country, two systems
      score:0:1
      points:sae:3
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describeCard("e1-sae-002", "Handover of Hong Kong 1997 played by LIO", [
  {
    it: "for points: the score still moves towards SAE, and SAE gets 2 points",
    map: true,
    rival: "points",
    story: `
      lasting:one country, two systems
      score:0:1
      points:sae:2
      points:lio:4
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "as LIO's lead card: the score moves towards SAE, and SAE gets 2 points",
    map: true,
    rival: "opening",
    story: `
      lasting:one country, two systems
      score:0:1
      points:sae:2
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "with no score track: the move does nothing and the card goes on",
    story: `
      points:lio:2
      lasting:one country, two systems
      points:sae:3
      points:lio:2
      points:sae:2
    `,
  },
]);

it("e1-sae-002 reaching SAE's end of the track wins at once: no points are given", () => {
  const told = atScore(19, () => playOnSixRegionMap(card));
  expect(told).toEqual(
    storyLines(`
      points:lio:2
      lasting:one country, two systems
      score:19:20
    `),
  );
});

describeOnceOnly("e1-sae-002", "Handover of Hong Kong 1997");

it("e1-sae-002 is SAE's Ops 4 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 4, "Handover of Hong Kong 1997"]);
});
