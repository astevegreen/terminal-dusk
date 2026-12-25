// e1-neu-009 Srebrenica and Dayton 1995: every spend this turn is worth 1 less, then the side that plays the card
// brokers the peace (1 influence in Serbia, and Escalation drops by 1).
import { expect, it } from "vitest";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-neu-009.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO plays it: each side's spends are worth 1 less, and LIO adds 1 in Serbia",
    story: `
      mod:both:-1:min1
      influence:lio:serbia:+1
      escalation:2:1
      points:sae:1
      points:lio:1
      points:sae:1
      escalation:1:0
    `,
  },
]);

// The six-region helper gives a neutral card to LIO. Held as SAE's card, the same effect is played by SAE.
const heldBySae = { ...card, affiliation: "sae" };
describeSixRegionCard(heldBySae, [
  {
    it: "when SAE plays it: SAE adds 1 in Serbia",
    story: `
      points:lio:2
      mod:both:-1:min1
      influence:sae:serbia:+1
      escalation:2:1
      points:lio:1
      points:sae:1
      escalation:1:0
    `,
  },
]);

it("e1-neu-009 is a neutral Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "Srebrenica and Dayton 1995"]);
});
