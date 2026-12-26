// ef-lio-003 Raid on Caracas 2026: SAE loses 2 influence in Venezuela and LIO adds 2; LIO gets 2 points for placing
// influence in the Americas; then SAE chooses whether to condemn the raid. Yes: the score moves 1 towards SAE. No: SAE
// adds 1 in Taiwan, and 1 more if Precedent set is lasting.
import { expect, it } from "vitest";
import {
  describeSixRegionCard,
  offersOnSixRegionMap,
  playOnSixRegionMap,
  withoutSpendLimits,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./ef-lio-003.json" with { type: "json" };

const VENEZUELA = [{ country: "venezuela", lio: 0, sae: 3 }];
/** Kosovo Declares Independence in an earlier turn: LIO's yes sets Precedent set, its no does not. */
const kosovo = (yes: boolean) => [{ card: "e2-neu-007", yes: { lio: yes } }];
/** What the card itself does to Taiwan and the score: the story up to the next play, which is SAE's. */
const answered = (lines: readonly string[]) => lines.slice(0, lines.indexOf("points:sae:2"));
const taiwan = (lines: readonly string[]) => answered(lines).filter((line) => line.includes(":taiwan:"));

describeSixRegionCard(card, [
  {
    it: "when SAE condemns the raid: Venezuela changes hands, LIO's 2 points, and the score moves 1 towards SAE",
    board: VENEZUELA,
    yes: { sae: true },
    story: `
      influence:sae:venezuela:-2
      influence:lio:venezuela:+2
      points:lio:2
      score:0:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("ef-lio-003: when SAE does not condemn it, SAE adds 1 in Taiwan and the score stays", () => {
  const lines = playOnSixRegionMap(card, { board: VENEZUELA, yes: { sae: false } });
  expect(taiwan(lines)).toEqual(["influence:sae:taiwan:+1"]);
  expect(lines.some((line) => line.startsWith("score:"))).toBe(false);
});

it("ef-lio-003: with Precedent set lasting, SAE's no adds 2 in Taiwan", () => {
  const lines = playOnSixRegionMap(card, { board: VENEZUELA, yes: { sae: false }, before: kosovo(true) });
  expect(taiwan(lines)).toEqual(["influence:sae:taiwan:+1", "influence:sae:taiwan:+1"]);
});

it("ef-lio-003: when the earlier card set no precedent, SAE's no adds 1", () => {
  const lines = playOnSixRegionMap(card, { board: VENEZUELA, yes: { sae: false }, before: kosovo(false) });
  expect(taiwan(lines)).toEqual(["influence:sae:taiwan:+1"]);
});

it("ef-lio-003: with Precedent set lasting, SAE's yes only moves the score", () => {
  const lines = playOnSixRegionMap(card, { board: VENEZUELA, yes: { sae: true }, before: kosovo(true) });
  expect(taiwan(lines)).toEqual([]);
  expect(answered(lines).filter((line) => line.startsWith("score:"))).toHaveLength(1);
});

it("ef-lio-003: SAE with 1 influence in Venezuela loses all it has", () => {
  const lines = playOnSixRegionMap(card, { board: [{ country: "venezuela", lio: 0, sae: 1 }], yes: { sae: true } });
  expect(lines.slice(0, 2)).toEqual(["influence:sae:venezuela:-1", "influence:lio:venezuela:+2"]);
});

it("ef-lio-003: SAE with nothing in Venezuela loses nothing, and LIO still adds 2", () => {
  const lines = playOnSixRegionMap(card, { yes: { sae: true } });
  expect(lines[0]).toBe("influence:lio:venezuela:+2");
  expect(lines.some((line) => line.startsWith("influence:sae:venezuela:-"))).toBe(false);
});

it("ef-lio-003: LIO's points are refused outside the Americas, and only place influence", () => {
  const board = [
    { country: "mexico", lio: 0, sae: 1 },
    { country: "poland", lio: 1, sae: 0 },
  ];
  const poland = { kind: "placeInfluence", country: "poland" } as const;
  const open = offersOnSixRegionMap(withoutSpendLimits(card), { board, yes: { sae: true } });
  const [free] = open.filter((offer) => offer.side === "lio");
  expect(free!.answers).toContain("intervene mexico");
  expect(free!.answers).toContain("realign");
  const [limited] = offersOnSixRegionMap(card, { board, yes: { sae: true } });
  expect(limited!.side).toBe("lio");
  expect(limited!.accepts(poland)).toBe(false);
  expect(limited!.accepts({ kind: "placeInfluence", country: "mexico" })).toBe(true);
  expect(limited!.answers).not.toContain("intervene mexico");
  expect(limited!.answers).not.toContain("realign");
  expect(limited!.accepts({ kind: "chooseAction", action: "realign" })).toBe(false);
});
