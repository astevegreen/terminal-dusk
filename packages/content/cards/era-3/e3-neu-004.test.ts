// e3-neu-004 Migration Crises 2015-19: SAE loses 1 influence in Venezuela and LIO adds 1 in Brazil; with proxy war
// lasting SAE adds 1 in Greece; then LIO opens the borders (1 in Germany, 1 point for SAE) or not (SAE adds 1 each in
// Italy and Greece). The influence shows on the six-region map. The proxy war cases play Syrian Intervention first.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-004.json" with { type: "json" };

const VENEZUELA = [{ country: "venezuela", lio: 0, sae: 2 }];
const EXODUS = `
  influence:sae:venezuela:-1
  influence:lio:brazil:+1
`;
const PROXY = "influence:sae:greece:+1";
const OPENS = `
  influence:lio:germany:+1
  points:sae:1
`;
const SHUTS = `
  influence:sae:italy:+1
  influence:sae:greece:+1
`;

/** LIO plays it: the Americas, what proxy war adds, what LIO's answer brings, then the rest of the turn (Escalation is lower after an earlier turn). */
const crises = (answer: string, proxy = "", exodus = EXODUS) => `
  ${exodus}
  ${proxy}
  ${answer}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:${proxy === "" ? "2:1" : "1:0"}
`;

describeSixRegionCard(card, [
  {
    it: "without proxy war, when LIO opens the borders: 1 in Germany, and SAE gets 1 point",
    board: VENEZUELA,
    yes: { lio: true },
    story: crises(OPENS),
  },
  {
    it: "without proxy war, when LIO does not: SAE adds 1 each in Italy and Greece",
    board: VENEZUELA,
    yes: { lio: false },
    story: crises(SHUTS),
  },
  {
    it: "after Syrian Intervention, when LIO opens the borders: SAE adds 1 in Greece first",
    before: ["e3-sae-008"],
    board: VENEZUELA,
    yes: { lio: true },
    story: crises(OPENS, PROXY),
  },
  {
    it: "after Syrian Intervention, when LIO does not: SAE adds 1 in Greece, then 1 each in Italy and Greece",
    before: ["e3-sae-008"],
    board: VENEZUELA,
    yes: { lio: false },
    story: crises(SHUTS, PROXY),
  },
  {
    it: "when SAE has nothing in Venezuela, it loses nothing there",
    yes: { lio: false },
    story: crises(SHUTS, "", "influence:lio:brazil:+1"),
  },
  {
    it: "when SAE plays it, LIO still chooses",
    playedBy: "sae",
    board: VENEZUELA,
    yes: { lio: true },
    story: `
      points:lio:2
      ${EXODUS}
      ${OPENS}
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-neu-004: the point SAE gets when the borders open only places influence", () => {
  const point = offersOnSixRegionMap(card, { board: VENEZUELA, yes: { lio: true } }).filter((o) => o.side === "sae");
  expect(point).toHaveLength(1);
  expect(point[0]!.answers).toContain("venezuela");
  expect(point[0]!.answers).not.toContain("place");
});
