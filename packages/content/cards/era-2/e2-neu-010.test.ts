// e2-neu-010 Mexican Drug War 2006: a draw from the deck of the side that played the card. On 4 or more, LIO adds 1
// influence in Mexico; otherwise each side loses 2 influence there, or all it has. LIO's Resilient institutions redraws
// its own 1 here when a higher number would help it (owner, 25 Dec 2026, in chat: "1 and 1"; docs/design/sides.md).
import { expect, it } from "vitest";
import {
  describeSixRegionCard,
  playOnSixRegionMap,
  redrawsUsedOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-neu-010.json" with { type: "json" };

/** The rest of the turn after LIO's play. */
const REST = `
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;
const BOTH_THERE = [{ country: "mexico", lio: 3, sae: 3 }];
const BOTH_LOSE = `
  influence:lio:mexico:-2
  influence:sae:mexico:-2
`;

describeSixRegionCard(card, [
  {
    it: "on a 4, LIO adds 1 influence in Mexico",
    draw: 4,
    board: BOTH_THERE,
    story: `draw:lio:4
      influence:lio:mexico:+1
      ${REST}`,
  },
  {
    it: "on a 3, each side loses 2 influence in Mexico",
    draw: 3,
    board: BOTH_THERE,
    story: `draw:lio:3 ${BOTH_LOSE} ${REST}`,
  },
  {
    it: "on a 3, a side with less than 2 there loses all it has, and a side with none loses nothing",
    draw: 3,
    board: [{ country: "mexico", lio: 0, sae: 1 }],
    story: `draw:lio:3
      influence:sae:mexico:-1
      ${REST}`,
  },
  {
    it: "when SAE plays it, the draw is from SAE's deck",
    playedBy: "sae",
    draw: 2,
    board: BOTH_THERE,
    story: `
      points:lio:2
      draw:sae:2
      ${BOTH_LOSE}
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

/** LIO with nothing in Mexico and SAE with 2: a 1 takes SAE's 2 away, and a 4 or more would still give LIO 1. */
const REDRAW = {
  resilient: true,
  draws: [1, 5],
  board: [{ country: "mexico", lio: 0, sae: 2 }],
} as const;

it("e2-neu-010: LIO's 1 is set aside for a second card, and the turn's use is spent", () => {
  expect(playOnSixRegionMap(card, REDRAW).slice(0, 4)).toEqual([
    "draw:lio:1",
    "redraw:lio",
    "draw:lio:5",
    "influence:lio:mexico:+1",
  ]);
  expect(redrawsUsedOnSixRegionMap(card, REDRAW)).toBe(1);
});
