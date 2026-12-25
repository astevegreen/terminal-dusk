// e2-lio-010 PEPFAR 2003: LIO adds 1 influence in Nigeria and 1 in Rwanda, then SAE chooses whether to join the effort:
// yes gives LIO 1 point that only places influence and lowers Escalation, no moves the score 1 towards LIO.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, offersOnSixRegionMap, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-010.json" with { type: "json" };

const AID = `
  influence:lio:nigeria:+1
  influence:lio:rwanda:+1
`;

describeSixRegionCard(card, [
  {
    it: "when SAE joins the effort: LIO gets 1 point and Escalation drops",
    yes: { sae: true },
    story: `
      ${AID}
      points:lio:1
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when SAE does not: the score moves 1 towards LIO",
    yes: { sae: false },
    story: `
      ${AID}
      score:0:-1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e2-lio-010: LIO's point only places influence", () => {
  const [placing] = offersOnSixRegionMap(card, { yes: { sae: true } });
  expect(placing!.side).toBe("lio");
  expect(placing!.answers).not.toContain("place");
});

it("e2-lio-010: from 1 step short, SAE's no wins the game for LIO at once", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { sae: false } }));
  expect(told).toEqual(storyLines(`${AID}\n score:-19:-20`));
});
