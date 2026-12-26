// e3-sae-011 Hong Kong Security Law 2020: SAE gets 3 points (4 after One country, two systems), then LIO chooses
// whether to impose sanctions. Yes: the score moves 1 towards LIO, and SAE gets 1 point at the end of the turn that
// only places influence. No: LIO adds 1 influence in Taiwan.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-011.json" with { type: "json" };

/** The story when SAE gets `n` points from the card and LIO says no. */
const noSanctions = (n: number) => `
  points:lio:2
  points:sae:${n}
  influence:lio:taiwan:+1
  points:lio:2
  points:sae:2
`;

/** The story when SAE gets `n` points from the card and LIO says yes, the score moving from `from`. */
const sanctions = (n: number, from: number) => `
  points:lio:2
  points:sae:${n}
  score:${from}:${from - 1}
  triggerSet:turnEnd
  points:lio:2
  points:sae:2
  triggerFired:turnEnd
  points:sae:1
`;

describeSixRegionCard(card, [
  {
    it: "without One country, two systems: SAE gets 3 points, and a no puts 1 LIO influence in Taiwan",
    yes: { lio: false },
    story: `${noSanctions(3)} escalation:2:1`,
  },
  {
    it: "without One country, two systems: a yes moves the score, and SAE's 1 point comes at the end of the turn",
    yes: { lio: true },
    story: `${sanctions(3, 0)} escalation:2:1`,
  },
  {
    it: "after Handover of Hong Kong: SAE gets 4 points, and a no puts 1 LIO influence in Taiwan",
    before: ["e1-sae-002"],
    yes: { lio: false },
    story: `${noSanctions(4)} escalation:1:0`,
  },
  {
    it: "after Handover of Hong Kong: SAE gets 4 points, and a yes moves the score back",
    before: ["e1-sae-002"],
    yes: { lio: true },
    story: `${sanctions(4, 1)} escalation:1:0`,
  },
]);

it("e3-sae-011: the point at the end of the turn only places influence", () => {
  const board = [{ country: "japan", lio: 1, sae: 2 }];
  const offers = offersOnSixRegionMap(card, { board, yes: { lio: true } });
  const last = offers.at(-1)!;
  expect(last.side).toBe("sae");
  expect(last.answers).toContain("japan");
  expect(last.accepts({ kind: "chooseAction", action: "intervene", country: "japan" })).toBe(false);
});
