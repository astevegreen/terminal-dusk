// e2-lio-015 Colour Revolutions 2003-05: LIO adds 1 influence in Georgia and gets 3 points that only place influence in
// Georgia, Ukraine and Kyrgyzstan, then SAE may crack down: yes gives SAE 3 points of the same kind and moves the score
// 1 towards LIO, no gives SAE 1 point that places influence anywhere.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { describeSixRegionCard, offersOnSixRegionMap, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-015.json" with { type: "json" };

const CROWDS = `
  influence:lio:georgia:+1
  points:lio:3
`;

/** LIO plays it: the crowds, what SAE's answer brings, then the rest of the turn. */
const spring = (answer: string) => `
  ${CROWDS}
  ${answer}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when SAE cracks down: 3 points to SAE, and the score moves 1 towards LIO",
    yes: { sae: true },
    story: spring("points:sae:3\n score:0:-1"),
  },
  { it: "when SAE lets go: 1 point to SAE", yes: { sae: false }, story: spring("points:sae:1") },
]);

/** The card with its spends free to place in any country. */
const anywhere: unknown = JSON.parse(JSON.stringify(card), (key, value: unknown) => (key === "in" ? undefined : value));
const POLAND = { kind: "placeInfluence", country: "poland" } as const;

it.each([
  ["LIO", "lio"],
  ["the SAE that cracks down", "sae"],
])("e2-lio-015: %s is refused a point outside the three countries", (_, side) => {
  const board = [{ country: "poland", lio: 1, sae: 1 }];
  const first = (file: unknown) =>
    offersOnSixRegionMap(file, { board, yes: { sae: true } }).find((offer) => offer.side === side)!;
  expect(first(anywhere).accepts(POLAND)).toBe(true);
  expect(first(card).accepts(POLAND)).toBe(false);
  expect(first(card).answers).toContain("georgia");
});

it("e2-lio-015: the SAE that lets go places its 1 point outside them too", () => {
  const offers = offersOnSixRegionMap(card, { board: [{ country: "poland", lio: 0, sae: 1 }], yes: { sae: false } });
  expect(offers.find((offer) => offer.side === "sae")!.accepts(POLAND)).toBe(true);
});

it("e2-lio-015: from 1 step short, the crackdown is paid for first, then LIO wins at once", () => {
  const told = atScore(-19, () => playOnSixRegionMap(card, { yes: { sae: true } }));
  expect(told).toEqual(storyLines(`${CROWDS}\n points:sae:3\n score:-19:-20`));
});
