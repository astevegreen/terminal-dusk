// e3-sae-010 Fall of Kabul 2021: LIO loses 2 influence in Afghanistan (or all it has), SAE adds 2 there and gets 1
// point that only places influence.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-010.json" with { type: "json" };

/** The story, with what LIO loses in Afghanistan. */
const kabul = (lioLoses: string) => `
  points:lio:2
  ${lioLoses}
  influence:sae:afghanistan:+2
  points:sae:1
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when LIO has nothing in Afghanistan: it loses nothing", story: kabul("") },
  {
    it: "when LIO has 1 there: it loses that 1",
    board: [{ country: "afghanistan", lio: 1, sae: 0 }],
    story: kabul("influence:lio:afghanistan:-1"),
  },
  {
    it: "when LIO has 3 there: it loses 2",
    board: [{ country: "afghanistan", lio: 3, sae: 0 }],
    story: kabul("influence:lio:afghanistan:-2"),
  },
]);

it("e3-sae-010: SAE's point only places influence", () => {
  const board = [{ country: "iran", lio: 1, sae: 0 }];
  const offers = offersOnSixRegionMap(card, { board });
  expect(offers.map((offer) => offer.side)).toEqual(["sae"]);
  expect(offers[0]!.answers).toContain("afghanistan");
  expect(offers[0]!.accepts({ kind: "chooseAction", action: "intervene", country: "iran" })).toBe(false);
});
