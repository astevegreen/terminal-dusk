// e2-sae-001 Invasion of Iraq 2003: LIO adds 1 influence in Iraq, Escalation rises, SAE gets 3 points (2 when LIO plays
// it), coalition fractures is recorded, then LIO may trust the informant: a draw of 4 or more gives LIO 1 point, a lower
// one moves the score 2 towards SAE. If LIO doesn't, SAE gets 1 point.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import card from "./e2-sae-001.json" with { type: "json" };

/** The card's first steps when SAE plays it, up to LIO's answer. */
const INVASION = `
  influence:lio:iraq:+1
  escalation:2:3
  points:sae:3
  lasting:coalition fractures
`;

/** SAE plays it: the invasion, what LIO's answer brings, then the rest of the turn. */
const war = (answer: string) => `
  points:lio:2
  ${INVASION}
  ${answer}
  points:lio:2
  points:sae:2
  escalation:3:2
`;

describeSixRegionCard(card, [
  { it: "when LIO does not trust the informant: SAE gets 1 point", yes: { lio: false }, story: war("points:sae:1") },
  {
    it: "when LIO trusts him and draws 4: LIO gets 1 point",
    yes: { lio: true },
    draw: 4,
    story: war("draw:lio:4\n points:lio:1"),
  },
  {
    it: "when LIO trusts him and draws 3: the score moves 2 towards SAE",
    yes: { lio: true },
    draw: 3,
    story: war("draw:lio:3\n score:0:2"),
  },
  {
    it: "when LIO plays it for points: SAE gets 2 points, then LIO uses the card's own",
    lioPlaysForPoints: true,
    yes: { lio: false },
    story: `
      influence:lio:iraq:+1
      escalation:2:3
      points:sae:2
      lasting:coalition fractures
      points:sae:1
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "when LIO picks it as its lead card: SAE gets 2 points",
    lioLeadsWith: true,
    yes: { lio: false },
    story: `
      influence:lio:iraq:+1
      escalation:2:3
      points:sae:2
      lasting:coalition fractures
      points:sae:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

it("e2-sae-001: from 2 steps short, the lost gamble wins the game for SAE at once: nothing more is asked or spent", () => {
  const told = atScore(18, () => playOnSixRegionMap(card, { yes: { lio: true }, draw: 3 }));
  expect(told).toEqual(storyLines(`points:lio:2\n ${INVASION}\n draw:lio:3\n score:18:20`));
});
