// ef-lio-001 Allied Drone Wall: LIO chooses whether to extend the wall to Ukraine. Yes: 2 influence in Ukraine. No: 3 in
// Poland. Either way, at the end of the turn LIO gets 2 points that only place influence (#426).
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./ef-lio-001.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO extends the wall: 2 influence in Ukraine, then 2 points at the end of the turn",
    yes: { lio: true },
    story: `
      influence:lio:ukraine:+2
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:lio:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO does not: 3 influence in Poland, then the same 2 points at the end of the turn",
    yes: { lio: false },
    story: `
      influence:lio:poland:+3
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:lio:2
      escalation:2:1
    `,
  },
]);

it.each([true, false])(
  "ef-lio-001: after either answer (yes: %s) the points at the turn's end only place influence",
  (yes) => {
    // With SAE in Ukraine, a point used as the player likes could intervene there.
    const board = [{ country: "ukraine", lio: 1, sae: 1 }];
    const turnEnd = offersOnSixRegionMap(card, { board, yes: { lio: yes } }).filter((offer) => offer.side === "lio");
    expect(turnEnd.length).toBeGreaterThan(0);
    for (const offer of turnEnd) {
      expect(offer.answers).toContain("ukraine");
      expect(offer.answers).not.toContain("intervene ukraine");
      expect(offer.answers).not.toContain("realign");
    }
  },
);
