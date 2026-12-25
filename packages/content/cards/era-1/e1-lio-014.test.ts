// e1-lio-014 End of the Soviet Union 1991: the score moves 2 towards LIO (1 when SAE plays it), LIO gains in three new
// states, then SAE rebuilds in Kazakhstan or takes 1 point. It reads no tag and takes no influence away.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-lio-014.json" with { type: "json" };

const NEW_STATES = `
  influence:lio:ukraine:+2
  influence:lio:estonia:+1
  influence:lio:georgia:+1
`;

describeSixRegionCard(card, [
  {
    it: "when LIO plays it and SAE says yes: the score moves 2 towards LIO and SAE adds 2 in Kazakhstan",
    yes: { sae: true },
    story: `
      score:0:-2
      ${NEW_STATES}
      influence:sae:kazakhstan:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO plays it and SAE says no: SAE gets 1 point",
    yes: { sae: false },
    story: `
      score:0:-2
      ${NEW_STATES}
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE plays it for points and says yes: the score moves only 1 towards LIO",
    saePlaysForPoints: true,
    yes: { sae: true },
    story: `
      points:lio:2
      score:0:-1
      ${NEW_STATES}
      influence:sae:kazakhstan:+2
      points:sae:4
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE plays it for points and says no: the score moves 1 and SAE gets 1 point before its own",
    saePlaysForPoints: true,
    yes: { sae: false },
    story: `
      points:lio:2
      score:0:-1
      ${NEW_STATES}
      points:sae:1
      points:sae:4
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it.each([
  ["from 2 steps short, LIO's play", -18, false, "score:-18:-20"],
  ["from 1 step short, LIO's play stops at the end", -19, false, "score:-19:-20"],
  ["from 1 step short, SAE's play", -19, true, "score:-19:-20"],
])("e1-lio-014 %s: LIO wins at once, with no influence added and no question asked", (_, score, bySae, moved) => {
  const told = atScore(score, () => playOnSixRegionMap(card, bySae ? { saePlaysForPoints: true } : {}));
  expect(told).toEqual(bySae ? ["points:lio:2", moved] : [moved]);
});

it("e1-lio-014 SAE's play from 2 steps short moves only 1, and the game goes on", () => {
  const told = atScore(-18, () => playOnSixRegionMap(card, { saePlaysForPoints: true, yes: { sae: false } }));
  expect(told.slice(1, 3)).toEqual(storyLines("score:-18:-19\n influence:lio:ukraine:+2"));
});

describeOnceOnly("e1-lio-014", "End of the Soviet Union 1991", { sae: true });

it("e1-lio-014 is LIO's Ops 4 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["lio", 4, "End of the Soviet Union 1991"]);
});
