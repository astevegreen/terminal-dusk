// e3-lio-001 Stuxnet 2010: a draw from LIO's deck (the World deck when SAE plays it), 1 more if programme revealed is
// lasting. On 3 or more LIO adds 3 influence in Iran and gets 1 point to use; otherwise SAE gets 1 point to use.
import { expect, it } from "vitest";
import {
  describeSixRegionCard,
  playOnSixRegionMap,
  redrawsUsedOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import type { SixRegionCase } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-001.json" with { type: "json" };

/** The rest of the turn after LIO's play. */
const REST = `
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;
const WORKS = `
  influence:lio:iran:+3
  points:lio:1
`;
const ESCAPES = "points:sae:1";

/** Natanz Revealed records programme revealed whatever the sides answer, but asks both of them first. */
const NATANZ = { card: "e2-neu-006", yes: { lio: false, sae: false } } as const;

/** The same draw without and after Natanz Revealed. Its turn leaves Escalation at 1, so this turn ends at 0. */
const drawn = (draw: number, works: boolean, tagged: boolean): SixRegionCase => ({
  it: `${tagged ? "after" : "without"} Natanz Revealed, a ${draw}: ${works ? "the sabotage works" : "the worm escapes"}`,
  draw,
  ...(tagged ? { before: [NATANZ] } : {}),
  story: `draw:lio:${draw}
    ${works ? WORKS : ESCAPES}
    ${tagged ? REST.replace("escalation:2:1", "escalation:1:0") : REST}`,
});

describeSixRegionCard(card, [
  drawn(2, false, false),
  drawn(3, true, false),
  drawn(1, false, true),
  drawn(2, true, true),
  {
    it: "when SAE plays it for points, the draw is from the World deck",
    saePlaysForPoints: true,
    draw: 3,
    story: `
      points:lio:2
      draw:world:3
      ${WORKS}
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-lio-001: LIO's 1 is set aside for a second card, and the turn's use is spent", () => {
  const redraw = { resilient: true, draws: [1, 3] } as const;
  expect(playOnSixRegionMap(card, redraw).slice(0, 5)).toEqual([
    "draw:lio:1",
    "redraw:lio",
    "draw:lio:3",
    "influence:lio:iran:+3",
    "points:lio:1",
  ]);
  expect(redrawsUsedOnSixRegionMap(card, redraw)).toBe(1);
});
