// e3-neu-003 Paris Agreement 2015: LIO stays (Escalation drops by 1, the score moves 1 towards LIO, SAE gets 1 point
// for placing influence) or leaves (the score moves 1 towards SAE, LIO gets 1 point to use).
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { playCard } from "../../src/test/playCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-003.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO stays: Escalation drops, the score moves towards LIO and SAE gets 1 point",
    yes: { lio: true },
    story: `
      escalation:2:1
      score:0:-1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when LIO leaves: the score moves towards SAE and LIO gets 1 point",
    yes: { lio: false },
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

it("e3-neu-003: with Escalation already at 0, LIO staying still moves the score and gives SAE its point", () => {
  // Two quiet turns first: Escalation falls 1 at each turn's end, from 2 to 0. The story has no Escalation line at all.
  const before = ["e1-sae-006", { card: "e1-sae-003", yes: { lio: false } }];
  const told = playCard("e3-neu-003", { map: true, before, yes: { lio: true } });
  expect(told).toEqual(
    storyLines(`
      score:0:-1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
    `),
  );
});

it("e3-neu-003: staying a step from LIO's end wins at once, before SAE's point", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { lio: true } }));
  expect(told).toEqual(storyLines("escalation:2:1\n score:-19:-20"));
});

it("e3-neu-003: leaving a step from SAE's end wins at once, before LIO's point", () => {
  const told = atScore(19, () => playOnSixRegionMap(card, { yes: { lio: false } }));
  expect(told).toEqual(storyLines("score:19:20"));
});

it("e3-neu-003 is a neutral Ops 1 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 1, "Paris Agreement 2015"]);
});
