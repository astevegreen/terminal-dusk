// e3-lio-009 Nordic Accession 2023-24: LIO adds 2 influence in Finland, then chooses whether to meet Turkey's terms.
// Yes: 3 influence in Turkey. No: 2 more in Finland and 1 point that only places influence.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-009.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO meets Turkey's terms: 2 influence in Finland and 3 in Turkey",
    yes: { lio: true },
    story: `
      influence:lio:finland:+2
      influence:lio:turkey:+3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO does not: 2 more in Finland, then 1 point",
    yes: { lio: false },
    story: `
      influence:lio:finland:+2
      influence:lio:finland:+2
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-lio-009: the point after a no only places influence", () => {
  const board = [{ country: "turkey", lio: 0, sae: 1 }];
  const offers = offersOnSixRegionMap(card, { board, yes: { lio: false } });
  expect(offers.map((offer) => offer.side)).toEqual(["lio"]);
  expect(offers[0]!.answers).toContain("finland");
  expect(offers[0]!.accepts({ kind: "chooseAction", action: "intervene", country: "turkey" })).toBe(false);
});
