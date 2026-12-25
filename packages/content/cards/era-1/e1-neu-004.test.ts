// e1-neu-004 Test Ban Treaty 1996: both sides secretly ratify or refuse. A refuser gets 1 point for placing influence,
// a lone ratifier moves the score 1 towards itself, and if both ratify Escalation drops by 1 instead. No tag is read.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { bothSidesAsked, storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-neu-004.json" with { type: "json" };

describeSixRegionCard(
  card,
  bothSidesAsked({
    yesYes: `
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
    yesNo: `
      score:0:-1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noYes: `
      points:lio:1
      score:0:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noNo: `
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  }),
);

// A neutral card does the same whoever plays it. Held as SAE's card, the helper has SAE play it.
const heldBySae = { ...card, affiliation: "sae" };
describeSixRegionCard(heldBySae, [
  {
    it: "when SAE plays it and only LIO ratifies, the score moves towards LIO",
    yes: { lio: true, sae: false },
    story: `
      points:lio:2
      score:0:-1
      points:sae:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE plays it and only SAE ratifies, the score moves towards SAE",
    yes: { lio: false, sae: true },
    story: `
      points:lio:2
      points:lio:1
      score:0:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-neu-004: a lone ratifier a step from its end wins at once; LIO's ratifying ends it before SAE's point", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { lio: true, sae: false } }));
  expect(told).toEqual(storyLines("score:-19:-20"));
});

it("e1-neu-004: SAE alone ratifying a step from its end wins at once, after LIO's point", () => {
  const told = atScore(19, () => playOnSixRegionMap(card, { yes: { lio: false, sae: true } }));
  expect(told).toEqual(storyLines("points:lio:1\n score:19:20"));
});

it("e1-neu-004 is a neutral Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "Test Ban Treaty 1996"]);
});
