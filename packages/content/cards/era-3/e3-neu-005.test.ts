// e3-neu-005 Populist Wave 2016-23: LIO loses 1 influence each in the United Kingdom and Italy, then SAE chooses
// whether to amplify it online. Yes: a draw from the playing side's deck; 4 or more, the score moves 1 towards SAE;
// otherwise LIO gets 1 point. At the end of the turn LIO gets 1 point that only places influence.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-005.json" with { type: "json" };

const board = [
  { country: "united-kingdom", lio: 2, sae: 0 },
  { country: "italy", lio: 1, sae: 0 },
];

const WAVE = `
  influence:lio:united-kingdom:-1
  influence:lio:italy:-1
`;

/** LIO plays it: the losses, what SAE's answer brings, the rest of the turn and LIO's point at its end. */
const lioPlays = (answer: string) => `
  ${WAVE}
  ${answer}
  triggerSet:turnEnd
  points:sae:2
  points:lio:2
  points:sae:2
  triggerFired:turnEnd
  points:lio:1
  escalation:2:1
`;

/** SAE plays it, after LIO's first play. */
const saePlays = (answer: string) => `
  points:lio:2
  ${WAVE}
  ${answer}
  triggerSet:turnEnd
  points:lio:2
  points:sae:2
  triggerFired:turnEnd
  points:lio:1
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when LIO plays it and SAE stays out", board, yes: { sae: false }, story: lioPlays("") },
  {
    it: "when LIO plays it, SAE amplifies and the draw is 3: LIO gets 1 point",
    board,
    yes: { sae: true },
    draw: 3,
    story: lioPlays("draw:lio:3\n points:lio:1"),
  },
  {
    it: "when LIO plays it, SAE amplifies and the draw is 4: the score moves 1 towards SAE",
    board,
    yes: { sae: true },
    draw: 4,
    story: lioPlays("draw:lio:4\n score:0:1"),
  },
  { it: "when SAE plays it and stays out", board, playedBy: "sae", yes: { sae: false }, story: saePlays("") },
  {
    it: "when SAE plays it, amplifies and draws a 3 from its own deck: LIO gets 1 point",
    board,
    playedBy: "sae",
    yes: { sae: true },
    draw: 3,
    story: saePlays("draw:sae:3\n points:lio:1"),
  },
  {
    it: "when SAE plays it, amplifies and draws a 4: the score moves 1 towards SAE",
    board,
    playedBy: "sae",
    yes: { sae: true },
    draw: 4,
    story: saePlays("draw:sae:4\n score:0:1"),
  },
  {
    // The draw settles SAE's choice, so it is made for SAE: LIO's Resilient institutions never redraws it (owner,
    // 26 Nov 2026: "No redraw"; docs/design/contingency-deck.md, "Whose bonuses apply").
    it: "when LIO plays it with Resilient institutions and draws a 1 for SAE's choice, the 1 stands",
    board,
    resilient: true,
    yes: { sae: true },
    draws: [1, 4],
    story: lioPlays("draw:lio:1\n points:lio:1"),
  },
  {
    it: "when SAE plays it with Resilient institutions, the draw is still made for SAE's choice and is redrawn",
    board,
    playedBy: "sae",
    resilient: true,
    yes: { sae: true },
    draws: [1, 4],
    story: saePlays("draw:sae:1\n redraw:sae\n draw:sae:4\n score:0:1"),
  },
]);

it("e3-neu-005: LIO's point at the end of the turn only places influence", () => {
  const offers = offersOnSixRegionMap(card, { board, yes: { sae: false } });
  const last = offers.at(-1)!;
  expect(last.side).toBe("lio");
  expect(last.answers).toContain("united-kingdom");
  expect(last.accepts({ kind: "chooseAction", action: "place" })).toBe(false);
});
