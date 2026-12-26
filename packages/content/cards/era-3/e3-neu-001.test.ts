// e3-neu-001 Arab Spring 2011: each side, in secret, backs the protesters (3 influence in Libya) or the old order (LIO
// adds 3 in Saudi Arabia, SAE adds 2 in Syria). LIO's answer counts first. Nothing is drawn. The influence shows on the
// six-region map.
import { expect, it } from "vitest";
import { describeSixRegionCard, eventsOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-001.json" with { type: "json" };

/** LIO plays it: what the two answers bring, then the rest of the turn. */
const spring = (outcome: string) => `
  ${outcome}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

const LIO_BACKS = "influence:lio:libya:+3";
const LIO_HOLDS = "influence:lio:saudi-arabia:+3";
const SAE_BACKS = "influence:sae:libya:+3";
const SAE_HOLDS = "influence:sae:syria:+2";

describeSixRegionCard(card, [
  {
    it: "when both back the protesters: each adds 3 in Libya, LIO first",
    yes: { lio: true, sae: true },
    story: spring(`${LIO_BACKS}\n${SAE_BACKS}`),
  },
  {
    it: "when only LIO backs them: LIO adds 3 in Libya, and SAE adds 2 in Syria",
    yes: { lio: true, sae: false },
    story: spring(`${LIO_BACKS}\n${SAE_HOLDS}`),
  },
  {
    it: "when only SAE backs them: LIO adds 3 in Saudi Arabia, and SAE adds 3 in Libya",
    yes: { lio: false, sae: true },
    story: spring(`${LIO_HOLDS}\n${SAE_BACKS}`),
  },
  {
    it: "when neither does: LIO adds 3 in Saudi Arabia, and SAE adds 2 in Syria",
    yes: { lio: false, sae: false },
    story: spring(`${LIO_HOLDS}\n${SAE_HOLDS}`),
  },
  {
    it: "when SAE plays it, the answers count the same",
    playedBy: "sae",
    yes: { lio: true, sae: false },
    story: `
      points:lio:2
      ${LIO_BACKS}
      ${SAE_HOLDS}
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it("e3-neu-001: no answer draws a number", () => {
  for (const lio of [true, false]) {
    for (const sae of [true, false]) {
      const events = eventsOnSixRegionMap(card, { yes: { lio, sae }, resilient: true });
      expect(events.filter((e) => e.kind === "contingencyDrawn")).toEqual([]);
    }
  }
  expect(JSON.stringify(card.effect)).not.toContain("drawContingency");
});
