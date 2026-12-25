// e2-sae-011 Munich Speech 2007: SAE gets 1 point that only places influence (2 if Kosovo War is lasting), then LIO may
// heed the warning: yes moves the score 1 towards SAE, no gives SAE 1 point to use.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-011.json" with { type: "json" };

/** SAE plays it: its points for placing, what LIO's answer brings, then the rest of the turn. */
const speech = (points: number, answer: string, escalation = "2:1") => `
  points:lio:2
  points:sae:${points}
  ${answer}
  points:lio:2
  points:sae:2
  escalation:${escalation}
`;

describeSixRegionCard(card, [
  {
    it: "when LIO heeds the warning: the score moves 1 towards SAE",
    yes: { lio: true },
    story: speech(1, "score:0:1"),
  },
  { it: "when LIO does not: SAE gets 1 more point", yes: { lio: false }, story: speech(1, "points:sae:1") },
  {
    it: "after the Kosovo War, SAE gets 2 points",
    before: [{ card: "e1-lio-015", yes: { sae: false } }],
    yes: { lio: true },
    // The Kosovo War's turn raises no Escalation, so this one starts a step lower.
    story: speech(2, "score:0:1", "1:0"),
  },
]);

it("e2-sae-011: the first point only places influence, and the one after a no may also intervene", () => {
  const [placing, using] = offersOnSixRegionMap(card, { yes: { lio: false } });
  expect(placing!.answers).not.toContain("place");
  expect(using!.answers).toContain("place");
});
