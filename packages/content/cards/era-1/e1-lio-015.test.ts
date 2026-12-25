// e1-lio-015 Kosovo War 1999: LIO takes Serbia by force, then SAE races for the airport (2 in Serbia) or lets it go
// (1 point). Either way the war is lasting.
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-lio-015.json" with { type: "json" };

const holds = (sae: number) => [{ country: "serbia", lio: 0, sae }];

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: SAE loses 2 in Serbia, LIO adds 3 and gets 1 point, and SAE adds 2",
    board: holds(3),
    yes: { sae: true },
    story: `
      lasting:Kosovo War
      influence:sae:serbia:-2
      influence:lio:serbia:+3
      points:lio:1
      influence:sae:serbia:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no: SAE gets 1 point",
    board: holds(3),
    yes: { sae: false },
    story: `
      lasting:Kosovo War
      influence:sae:serbia:-2
      influence:lio:serbia:+3
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE has only 1 in Serbia, it loses all it has",
    board: holds(1),
    yes: { sae: false },
    story: `
      lasting:Kosovo War
      influence:sae:serbia:-1
      influence:lio:serbia:+3
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE has nothing in Serbia, it loses nothing and the card goes on",
    yes: { sae: true },
    story: `
      lasting:Kosovo War
      influence:lio:serbia:+3
      points:lio:1
      influence:sae:serbia:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e1-lio-015 is LIO's Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["lio", 3, "Kosovo War 1999"]);
});
