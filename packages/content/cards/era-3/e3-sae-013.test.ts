// e3-sae-013 Eurozone Crisis 2010: the score moves 1 towards SAE and SAE adds 3 influence in Greece. Then LIO chooses
// whether to bail Greece out. Yes: LIO adds 3 there, and SAE gets 1 point that only places influence. No: LIO gets 1
// point to use.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-013.json" with { type: "json" };

const BAIL_OUT = `
  influence:lio:greece:+3
  points:sae:1
`;
const LET_GO = "points:lio:1";

/** SAE plays it, after LIO's first play. */
const crisis = (answered: string) => `
  points:lio:2
  score:0:1
  influence:sae:greece:+3
  ${answered}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** LIO plays it for points: the event first, then LIO's own 2 points. */
const playedByLio = (answered: string) => `
  score:0:1
  influence:sae:greece:+3
  ${answered}
  points:lio:2
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when LIO bails Greece out: LIO adds 3 there and SAE gets 1 point",
    yes: { lio: true },
    story: crisis(BAIL_OUT),
  },
  { it: "when LIO does not: LIO gets 1 point", yes: { lio: false }, story: crisis(LET_GO) },
  {
    it: "when LIO plays it for points and bails Greece out",
    lioPlaysForPoints: true,
    yes: { lio: true },
    story: playedByLio(BAIL_OUT),
  },
  {
    it: "when LIO plays it for points and does not bail Greece out",
    lioPlaysForPoints: true,
    yes: { lio: false },
    story: playedByLio(LET_GO),
  },
]);

it("e3-sae-013: SAE's point on a yes only places influence, and LIO's point on a no is to use", () => {
  const onYes = offersOnSixRegionMap(card, { yes: { lio: true } });
  expect(onYes.map((offer) => offer.side)).toEqual(["sae"]);
  expect(onYes[0]!.answers.filter((answer) => /^(?:place|realign|intervene)/.test(answer))).toEqual([]);
  const onNo = offersOnSixRegionMap(card, { yes: { lio: false } });
  expect(onNo[0]!.side).toBe("lio");
  // A point to use opens the action menu: place, or intervene where SAE now has influence.
  expect(onNo[0]!.answers).toContain("place");
  expect(onNo[0]!.answers).toContain("intervene greece");
});

it("e3-sae-013 is an SAE Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 2, "Eurozone Crisis 2010"]);
});
