// e3-neu-007 AI Compute Race 2022-25: both sides answer at once, in secret, each its own question. LIO publishes its
// models (2 points) or not; SAE copies them or not. Copying published models moves the score 1 towards SAE and gives
// SAE 1 point; copying when nothing was published moves the score 1 towards LIO; not copying gives SAE 1 point.
import { expect, it } from "vitest";
import { sideQuestions } from "../../schema/sideQuestions.ts";
import { atScore } from "../../src/test/atScore.ts";
import { bothSidesAsked, storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-007.json" with { type: "json" };

describeSixRegionCard(
  card,
  bothSidesAsked({
    yesYes: `
      points:lio:2
      score:0:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    yesNo: `
      points:lio:2
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noYes: `
      score:0:-1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noNo: `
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
    it: "when SAE plays it, the publishing question is still LIO's and the copying one SAE's",
    yes: { lio: true, sae: false },
    story: `
      points:lio:2
      points:lio:2
      points:sae:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-neu-007 asks each side its own question, and answers each with its own lines", () => {
  expect(sideQuestions(card.text.rules)).toEqual({ lio: "Publish the models?", sae: "Copy them?" });
  expect(Object.keys(card.text.sideAnswers)).toEqual(["lio", "sae"]);
});

it("e3-neu-007: a copy that takes SAE to its end wins at once, before SAE's point", () => {
  const told = atScore(19, () => playOnSixRegionMap(card, { yes: { lio: true, sae: true } }));
  expect(told).toEqual(storyLines("points:lio:2\n score:19:20"));
});

it("e3-neu-007 is a neutral Ops 2 card, named with its years", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "AI Compute Race 2022-25"]);
});
