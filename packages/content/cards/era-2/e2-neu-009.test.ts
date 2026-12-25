// e2-neu-009 Mumbai Attacks 2008: each side, in secret, sends an envoy to Pakistan or not. Both: Escalation drops by 1.
// Then, LIO first, a side that sent one adds 2 influence there, and a side that didn't gets 1 point for any action
// outside East and South Asia. The influence shows on the six-region map.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-neu-009.json" with { type: "json" };

/** LIO plays it: what the answers bring, then the rest of the turn and Escalation at its end. */
const mumbai = (outcome: string, escalation = "2:1") => `
  ${outcome}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:${escalation}
`;

describeSixRegionCard(card, [
  {
    it: "when both send one: Escalation drops by 1, then each adds 2 in Pakistan, LIO first",
    yes: { lio: true, sae: true },
    story: mumbai(
      `escalation:2:1
       influence:lio:pakistan:+2
       influence:sae:pakistan:+2`,
      "1:0",
    ),
  },
  {
    it: "when only LIO sends one: it adds 2 in Pakistan, and SAE gets 1 point",
    yes: { lio: true, sae: false },
    story: mumbai(`influence:lio:pakistan:+2
       points:sae:1`),
  },
  {
    it: "when only SAE sends one: LIO gets 1 point, then SAE adds 2 in Pakistan",
    yes: { lio: false, sae: true },
    story: mumbai(`points:lio:1
       influence:sae:pakistan:+2`),
  },
  {
    it: "when neither does: 1 point each, LIO first",
    yes: { lio: false, sae: false },
    story: mumbai(`points:lio:1
       points:sae:1`),
  },
]);

it.each([
  ["lio", "mexico"],
  ["sae", "poland"],
] as const)("e2-neu-009: %s, having stayed out, cannot spend its point in East and South Asia", (side, elsewhere) => {
  // LIO needs a foothold in Japan to reach it at all; SAE reaches it from North Korea's side of the map.
  const board = [{ country: "japan", lio: 1, sae: 0 }];
  const reached = (file: unknown) =>
    offersOnSixRegionMap(file, { board, yes: { lio: false, sae: false } })
      .filter((offer) => offer.side === side)
      .flatMap((offer) => offer.answers);
  expect(reached(withoutSpendLimits(card))).toContain("japan");
  expect(reached(card)).not.toContain("japan");
  expect(reached(card)).toContain(elsewhere);
});
