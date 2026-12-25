// e1-lio-013 Oslo Accords 1993: LIO gains in Israel, then SAE backs the spoilers (1 in Lebanon, and the score moves
// towards LIO) or does not (Escalation drops). It reads no tag and takes no influence away.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import card from "./e1-lio-013.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: SAE adds 1 in Lebanon and the score moves 1 towards LIO",
    yes: { sae: true },
    story: `
      influence:lio:israel:+1
      influence:sae:lebanon:+1
      score:0:-1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no: Escalation drops by 1 and the score stays",
    yes: { sae: false },
    story: `
      influence:lio:israel:+1
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when SAE plays it for points and says yes, the score still moves towards LIO",
    saePlaysForPoints: true,
    yes: { sae: true },
    story: `
      points:lio:2
      influence:lio:israel:+1
      influence:sae:lebanon:+1
      score:0:-1
      points:sae:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-lio-013 reaching LIO's end of the track wins at once: nothing more is played", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { sae: true } }));
  expect(told).toEqual(
    storyLines(`
      influence:lio:israel:+1
      influence:sae:lebanon:+1
      score:-19:-20
    `),
  );
});

it("e1-lio-013 is LIO's Ops 1 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["lio", 1, "Oslo Accords 1993"]);
});
