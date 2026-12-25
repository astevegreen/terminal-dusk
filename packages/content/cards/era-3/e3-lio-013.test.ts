// e3-lio-013 Fall of the Assad Regime 2024: SAE loses 3 influence in Syria (or all it has), LIO adds 3 there and gets
// 1 point, 2 if proxy war is lasting, then SAE moves its bases to Libya or places 1 point. The influence shows on the
// six-region map. The proxy war cases play Syrian Intervention first, which leaves SAE with 3 or more in Syria.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-013.json" with { type: "json" };

const syria = (sae: number) => [{ country: "syria", lio: 0, sae }];

/** LIO plays it: what SAE loses, LIO's 3 and its points, what SAE's answer brings, then the rest of the turn. */
const fall = (lost: string, points: number, answer: string, escalation = "2:1") => `
  ${lost}
  influence:lio:syria:+3
  points:lio:${points}
  ${answer}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:${escalation}
`;

const LOSES_3 = "influence:sae:syria:-3";
const MOVES = "influence:sae:libya:+2";
const STAYS = "points:sae:1";

describeSixRegionCard(card, [
  {
    it: "without proxy war, when SAE moves its bases: LIO gets 1 point, and SAE adds 2 in Libya",
    board: syria(3),
    yes: { sae: true },
    story: fall(LOSES_3, 1, MOVES),
  },
  {
    it: "without proxy war, when SAE does not: LIO gets 1 point, and SAE gets 1 point",
    board: syria(3),
    yes: { sae: false },
    story: fall(LOSES_3, 1, STAYS),
  },
  {
    it: "after Syrian Intervention, when SAE moves its bases: LIO gets 2 points, and SAE adds 2 in Libya",
    before: ["e3-sae-008"],
    yes: { sae: true },
    story: fall(LOSES_3, 2, MOVES, "1:0"),
  },
  {
    it: "after Syrian Intervention, when SAE does not: LIO gets 2 points, and SAE gets 1 point",
    before: ["e3-sae-008"],
    yes: { sae: false },
    story: fall(LOSES_3, 2, STAYS, "1:0"),
  },
  {
    it: "when SAE has 2 in Syria, it loses all it has",
    board: syria(2),
    yes: { sae: true },
    story: fall("influence:sae:syria:-2", 1, MOVES),
  },
  {
    it: "when SAE has nothing in Syria, it loses nothing and LIO still adds 3",
    yes: { sae: true },
    story: fall("", 1, MOVES),
  },
  {
    it: "when SAE plays it for points, SAE still chooses",
    saePlaysForPoints: true,
    board: syria(3),
    yes: { sae: true },
    story: `
      points:lio:2
      ${LOSES_3}
      influence:lio:syria:+3
      points:lio:1
      ${MOVES}
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-lio-013: the point SAE gets for keeping its bases where they are only places influence", () => {
  const board = [...syria(3), { country: "poland", lio: 0, sae: 1 }];
  const point = offersOnSixRegionMap(card, { board, yes: { sae: false } }).filter((o) => o.side === "sae");
  expect(point).toHaveLength(1);
  expect(point[0]!.answers).toContain("poland");
  expect(point[0]!.answers).not.toContain("place");
});
