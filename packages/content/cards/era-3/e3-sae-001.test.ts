// e3-sae-001 Global Financial Crisis 2008: the score moves 1 towards SAE, LIO loses 2 influence in Germany (or all it
// has), then SAE gets 1 point that only places influence.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-001.json" with { type: "json" };

const inGermany = (lio: number) => [{ country: "germany", lio, sae: 0 }];

/** SAE plays it, after LIO's first play. `lost` is what LIO loses in Germany. */
const crisis = (lost: string) => `
  points:lio:2
  score:0:1
  ${lost}
  points:sae:1
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when LIO has 3 in Germany, it loses 2",
    board: inGermany(3),
    story: crisis("influence:lio:germany:-2"),
  },
  {
    it: "when LIO has only 1 in Germany, it loses all it has",
    board: inGermany(1),
    story: crisis("influence:lio:germany:-1"),
  },
  {
    it: "when LIO has nothing in Germany, it loses nothing: the score still moves and SAE gets its point",
    story: crisis(""),
  },
  {
    it: "when LIO plays it for points, the crisis happens just the same",
    lioPlaysForPoints: true,
    board: inGermany(3),
    story: `
      score:0:1
      influence:lio:germany:-2
      points:sae:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-sae-001: SAE's 1 point only places influence", () => {
  // LIO has influence in Germany after the loss, so a point to use could intervene there.
  const board = inGermany(3);
  const [toUse] = offersOnSixRegionMap(withoutSpendLimits(card), { board });
  expect(toUse!.answers).toContain("intervene germany");
  const offers = offersOnSixRegionMap(card, { board });
  expect(offers.map((offer) => offer.side)).toEqual(["sae"]);
  expect(offers[0]!.answers.length).toBeGreaterThan(1);
  expect(offers[0]!.answers.filter((answer) => /^(?:place|realign|intervene)/.test(answer))).toEqual([]);
});

it("e3-sae-001 is an SAE Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 2, "Global Financial Crisis 2008"]);
});
