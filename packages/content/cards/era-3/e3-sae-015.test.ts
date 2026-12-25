// e3-sae-015 Coups in the Sahel 2020-23: SAE adds 1 influence in Nigeria and gets 1 point that only places influence;
// after each of LIO's later plays this turn (lead cards don't count), SAE adds 1 more in Nigeria.
import { expect, it } from "vitest";
import {
  describeSixRegionCard,
  eventsOnSixRegionMap,
  offersOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-015.json" with { type: "json" };

/** The card's own steps: the influence, the point, and the wait for LIO's plays. */
const COUP = `
  influence:sae:nigeria:+1
  points:sae:1
  triggerSet:cardPlayed
`;

/** One more coup, after a play of LIO's. */
const MORE = `
  triggerFired:cardPlayed
  influence:sae:nigeria:+1
`;

/** SAE plays it as its first play, after LIO's first: 1 later play of LIO's. */
const PLAYED = `
  points:lio:2
  ${COUP}
  points:lio:2
  ${MORE}
  points:sae:2
`;

describeSixRegionCard(card, [
  {
    it: "when SAE plays it after LIO's first play: 1 more after LIO's second, none after SAE's own",
    story: `${PLAYED} escalation:2:1`,
  },
  {
    // Turn 2, so SAE's lead card resolves before LIO's (leadOrder.ts): LIO's lead card comes later, and adds nothing.
    it: "when SAE leads with it: 1 more after each of LIO's 2 plays, none after LIO's lead card",
    before: ["e2-lio-012"],
    saeLeadsWith: true,
    story: `
      ${COUP}
      points:lio:2
      ${MORE}
      points:sae:2
      points:lio:2
      ${MORE}
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when LIO leads with it: 1 more after each of LIO's 2 plays",
    lioLeadsWith: true,
    story: `
      ${COUP}
      points:lio:2
      ${MORE}
      points:sae:2
      points:lio:2
      ${MORE}
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO plays it for points: that play adds nothing, LIO's later one does",
    lioPlaysForPoints: true,
    story: `
      ${COUP}
      points:lio:2
      points:sae:2
      points:lio:2
      ${MORE}
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "counts a card LIO plays for its event as well as one played for points",
    lioPlaysEvents: true,
    story: `
      ${COUP}
      ${MORE}
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "counts LIO's extra play from the tech race",
    lioHoldsHypersonics: true,
    story: `
      ${PLAYED}
      points:lio:2
      ${MORE}
      escalation:2:1
    `,
  },
  {
    it: "stops at the turn's end: LIO's plays of the next turn add nothing",
    turnAfter: true,
    story: `
      ${PLAYED}
      escalation:2:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
]);

it("e3-sae-015: the trigger is ended when the turn ends", () => {
  const ended = eventsOnSixRegionMap(card).filter((event) => event.kind === "triggerEnded");
  expect(ended).toEqual([expect.objectContaining({ hook: "cardPlayed", source: "e3-sae-015" })]);
});

it("e3-sae-015: SAE's point only places influence", () => {
  const board = [{ country: "libya", lio: 1, sae: 1 }];
  const [offer] = offersOnSixRegionMap(card, { board });
  expect(offer!.side).toBe("sae");
  expect(offer!.answers).toContain("nigeria");
  expect(offer!.accepts({ kind: "chooseAction", action: "intervene", country: "libya" })).toBe(false);
});
