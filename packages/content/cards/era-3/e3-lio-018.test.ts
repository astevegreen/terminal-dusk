// e3-lio-018 Iran Nuclear Deal 2015: LIO adds 3 influence in Iran (4 if programme revealed is lasting), the score moves
// 1 towards LIO, then LIO chooses whether to keep the deal. Yes: Escalation drops by 1, and SAE gets 1 point for placing
// influence. No: SAE adds 3 influence in Iran, and LIO gets 1 point for placing.
import { describe, expect, it } from "vitest";
import { storyLines } from "../../src/test/describeCard.ts";
import { atScore } from "../../src/test/atScore.ts";
import {
  describeSixRegionCard,
  offersOnSixRegionMap,
  playOnSixRegionMap,
  withoutSpendLimits,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-018.json" with { type: "json" };

/** The rest of the turn after LIO's play, without the turn's end. */
const REST = `
  points:sae:2
  points:lio:2
  points:sae:2
`;
const OPENED = `
  influence:lio:iran:+3
  score:0:-1
`;
/** The same after Natanz Revealed: 1 more in Iran. */
const OPENED_TAGGED = `
  influence:lio:iran:+3
  influence:lio:iran:+1
  score:0:-1
`;
const WALKS = `
  influence:sae:iran:+3
  points:lio:1
`;
/** Natanz Revealed records programme revealed whatever the sides answer, but asks both of them first. */
const NATANZ = { card: "e2-neu-006", yes: { lio: false, sae: false } } as const;
/** Two earlier turns that leave Iran and the score alone: Escalation falls 1 at each one's end, from 2 to 0. */
const CALM = ["e2-neu-010", "e2-lio-006"].map((id) => ({ card: id, yes: { sae: false } }));

describeSixRegionCard(card, [
  {
    it: "when LIO keeps the deal: Escalation drops by 1, and SAE gets 1 point",
    yes: { lio: true },
    story: `${OPENED}
      escalation:2:1
      points:sae:1
      ${REST}
      escalation:1:0`,
  },
  {
    it: "when LIO walks away: SAE adds 3 in Iran, and LIO gets 1 point",
    yes: { lio: false },
    story: `${OPENED} ${WALKS} ${REST}
      escalation:2:1`,
  },
  {
    it: "after Natanz Revealed, keeping the deal: LIO adds 4 in Iran in all",
    before: [NATANZ],
    yes: { lio: true },
    story: `${OPENED_TAGGED}
      escalation:1:0
      points:sae:1
      ${REST}`,
  },
  {
    it: "after Natanz Revealed, walking away: LIO adds 4 in Iran in all, and SAE 3",
    before: [NATANZ],
    yes: { lio: false },
    story: `${OPENED_TAGGED} ${WALKS} ${REST}
      escalation:1:0`,
  },
  {
    it: "with Escalation already at 0, keeping the deal lowers nothing, and SAE still gets 1 point",
    before: CALM,
    yes: { lio: true },
    story: `${OPENED}
      points:sae:1
      ${REST}`,
  },
  {
    it: "when SAE plays it for points and LIO keeps the deal: LIO still chooses, then SAE gets the deal's point and its own",
    saePlaysForPoints: true,
    yes: { lio: true },
    story: `
      points:lio:2
      ${OPENED}
      escalation:2:1
      points:sae:1
      points:sae:3
      points:lio:2
      points:sae:2
      escalation:1:0`,
  },
  {
    it: "when SAE plays it for points and LIO walks away: SAE adds 3 in Iran and LIO gets 1 point before SAE's own",
    saePlaysForPoints: true,
    yes: { lio: false },
    story: `
      points:lio:2
      ${OPENED} ${WALKS}
      points:sae:3
      points:lio:2
      points:sae:2
      escalation:2:1`,
  },
]);

describe("e3-lio-018", () => {
  // Each side has a country the other reaches, so an intervention is possible.
  const board = [
    { country: "israel", lio: 0, sae: 1 },
    { country: "syria", lio: 1, sae: 0 },
  ];
  const offers = (file: unknown, keep: boolean) => offersOnSixRegionMap(file, { board, yes: { lio: keep } });

  it.each([
    { keep: true, side: "sae", country: "syria" },
    { keep: false, side: "lio", country: "israel" },
  ])("$side's point only places influence", ({ keep, side, country }) => {
    const intervention = { kind: "chooseAction", action: "intervene", country } as const;
    const [first] = offers(card, keep);
    expect(first!.side).toBe(side);
    expect(first!.answers).toContain(country);
    expect(first!.accepts(intervention)).toBe(false);
    expect(offers(withoutSpendLimits(card), keep)[0]!.accepts(intervention)).toBe(true);
  });

  it("from 1 step short, the deal wins the game for LIO at once: nothing more is asked or spent", () => {
    const told = atScore(-19, () => playOnSixRegionMap(card));
    expect(told).toEqual(storyLines("influence:lio:iran:+3\n score:-19:-20"));
  });
});
