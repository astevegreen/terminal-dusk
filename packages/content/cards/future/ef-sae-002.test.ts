// ef-sae-002 Cable Cut in the Baltic 2024: LIO loses 2 influence in Germany, then chooses whether to board the suspected
// ship. Yes: SAE gets 1 point. No: LIO loses 1 influence in Poland and SAE adds 2 there.
import { expect, it } from "vitest";
import { describeSixRegionCard, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./ef-sae-002.json" with { type: "json" };

const BALTIC = [
  { country: "germany", lio: 3, sae: 0 },
  { country: "poland", lio: 2, sae: 0 },
];

describeSixRegionCard(card, [
  {
    it: "when LIO boards the ship: 2 influence lost in Germany and 1 point for SAE",
    board: BALTIC,
    yes: { lio: true },
    story: `
      points:lio:2
      influence:lio:germany:-2
      points:sae:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO lets it sail: 2 lost in Germany, 1 lost in Poland and 2 SAE influence there",
    board: BALTIC,
    yes: { lio: false },
    story: `
      points:lio:2
      influence:lio:germany:-2
      influence:lio:poland:-1
      influence:sae:poland:+2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("ef-sae-002: LIO with nothing in Germany loses nothing there, and still chooses", () => {
  const board = [{ country: "poland", lio: 2, sae: 0 }];
  const lines = playOnSixRegionMap(card, { board, yes: { lio: false } });
  expect(lines.filter((line) => line.includes(":germany:-"))).toEqual([]);
  expect(lines).toContain("influence:lio:poland:-1");
  expect(lines).toContain("influence:sae:poland:+2");
});

it("ef-sae-002: LIO with 1 influence in Germany loses all it has", () => {
  const board = [{ country: "germany", lio: 1, sae: 0 }];
  const lines = playOnSixRegionMap(card, { board, yes: { lio: true } });
  expect(lines).toContain("influence:lio:germany:-1");
});
