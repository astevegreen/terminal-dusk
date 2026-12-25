// e3-lio-014 Defence of Kyiv 2022: SAE loses 2 influence in Ukraine (or all it has) and LIO adds 2 there, the score
// moves 1 towards LIO, and at the end of the turn LIO gets 1 point for placing influence. Once-only.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, offersOnSixRegionMap, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-014.json" with { type: "json" };

const UKRAINE = [{ country: "ukraine", lio: 0, sae: 3 }];

/** The card's steps, SAE losing `lost` in Ukraine. */
const defence = (lost = 2) => `
  ${lost === 0 ? "" : `influence:sae:ukraine:-${lost}`}
  influence:lio:ukraine:+2
  score:0:-1
  triggerSet:turnEnd
`;

/** The point at the turn's end, after the last play. */
const TURN_END = `
  triggerFired:turnEnd
  points:lio:1
  escalation:2:1
`;

/** LIO plays it: the event, the rest of the turn's plays, then the turn's end. */
const byLio = (lost: number) => `
  ${defence(lost)}
  points:sae:2
  points:lio:2
  points:sae:2
  ${TURN_END}
`;

describeSixRegionCard(card, [
  { it: "SAE loses 2 in Ukraine, LIO adds 2, the score moves and a point follows", board: UKRAINE, story: byLio(2) },
  {
    it: "when SAE has 1 in Ukraine, it loses that 1",
    board: [{ country: "ukraine", lio: 0, sae: 1 }],
    story: byLio(1),
  },
  { it: "when SAE has nothing in Ukraine, the rest still happens", story: byLio(0) },
  {
    it: "when SAE plays it for points: the same event, then SAE's own 4 points",
    board: UKRAINE,
    saePlaysForPoints: true,
    story: `
      points:lio:2
      ${defence()}
      points:sae:4
      points:lio:2
      points:sae:2
      ${TURN_END}
    `,
  },
]);

it("e3-lio-014: the point at the turn's end places influence only", () => {
  const offers = offersOnSixRegionMap(card, { board: UKRAINE });
  expect(offers.length).toBeGreaterThan(0);
  for (const offer of offers) {
    expect(offer.side).toBe("lio");
    expect(offer.accepts({ kind: "chooseAction", action: "realign" })).toBe(false);
  }
});

it.each([
  { how: {}, earlier: "" },
  // SAE holds the card, so LIO's own play comes before SAE's.
  { how: { saePlaysForPoints: true }, earlier: "points:lio:2" },
] as const)("e3-lio-014: a step from LIO's end, the score move wins the game at once ($how)", ({ how, earlier }) => {
  const options = { board: UKRAINE, ...how };
  expect(atScore(-19, () => playOnSixRegionMap(card, options))).toEqual(
    storyLines(`
        ${earlier}
        influence:sae:ukraine:-2
        influence:lio:ukraine:+2
        score:-19:-20
      `),
  );
  // Nothing after it is asked or spent.
  expect(atScore(-19, () => offersOnSixRegionMap(card, options))).toEqual([]);
});

describeOnceOnly("e3-lio-014", "Defence of Kyiv 2022");
