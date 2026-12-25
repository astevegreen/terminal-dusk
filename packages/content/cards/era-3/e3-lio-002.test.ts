// e3-lio-002 Neptune Spear 2011: LIO chooses whether to go in alone. Yes: a draw from LIO's deck (the World deck when
// SAE plays it); on 4 or more the score moves 1 towards LIO and LIO gets 1 point for placing influence, otherwise SAE
// adds 2 influence in Pakistan. No: LIO adds 3 influence in Pakistan.
import { describe, expect, it } from "vitest";
import { storyLines } from "../../src/test/describeCard.ts";
import { atScore } from "../../src/test/atScore.ts";
import {
  describeSixRegionCard,
  offersOnSixRegionMap,
  playOnSixRegionMap,
  redrawsUsedOnSixRegionMap,
  withoutSpendLimits,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-002.json" with { type: "json" };

/** The rest of the turn after LIO's play. */
const REST = `
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;
const PAID_OFF = `
  score:0:-1
  points:lio:1
`;
const CAUGHT = "influence:sae:pakistan:+2";

describeSixRegionCard(card, [
  {
    it: "alone on a 4: the score moves 1 towards LIO, and LIO gets 1 point",
    yes: { lio: true },
    draw: 4,
    story: `draw:lio:4 ${PAID_OFF} ${REST}`,
  },
  {
    it: "alone on a 3: SAE adds 2 influence in Pakistan",
    yes: { lio: true },
    draw: 3,
    story: `draw:lio:3
      ${CAUGHT}
      ${REST}`,
  },
  {
    it: "telling Pakistan first: LIO adds 3 influence there, and nothing is drawn",
    yes: { lio: false },
    story: `
      influence:lio:pakistan:+3
      ${REST}`,
  },
  {
    it: "when SAE plays it for points, LIO still chooses and the draw is from the World deck",
    saePlaysForPoints: true,
    yes: { lio: true },
    draw: 4,
    story: `
      points:lio:2
      draw:world:4
      ${PAID_OFF}
      points:sae:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describe("e3-lio-002", () => {
  // SAE holds a country LIO reaches, so an intervention is possible there.
  const board = [{ country: "israel", lio: 1, sae: 1 }];
  const intervention = { kind: "chooseAction", action: "intervene", country: "israel" } as const;
  const offers = (file: unknown) => offersOnSixRegionMap(file, { board, yes: { lio: true }, draw: 4 });

  it("the point only places influence", () => {
    const [first] = offers(card);
    expect(first!.answers).toContain("israel");
    expect(first!.accepts(intervention)).toBe(false);
    expect(offers(withoutSpendLimits(card))[0]!.accepts(intervention)).toBe(true);
  });

  it("alone, LIO's 1 is set aside for a second card, and the turn's use is spent", () => {
    const redraw = { resilient: true, draws: [1, 4], yes: { lio: true } } as const;
    expect(playOnSixRegionMap(card, redraw).slice(0, 5)).toEqual([
      "draw:lio:1",
      "redraw:lio",
      "draw:lio:4",
      "score:0:-1",
      "points:lio:1",
    ]);
    expect(redrawsUsedOnSixRegionMap(card, redraw)).toBe(1);
  });

  it("from 1 step short, the raid that works wins the game for LIO at once: the point is never spent", () => {
    const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { lio: true }, draw: 4 }));
    expect(told).toEqual(storyLines("draw:lio:4\n score:-19:-20"));
  });
});
