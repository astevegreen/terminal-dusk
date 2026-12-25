// e2-sae-003 Olympic Summer 2008: the score moves 1 towards SAE, and at the end of the turn SAE gets 4 points (3 when
// LIO plays it) that only place influence, at most 1 in each country. Once-only.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import {
  describeSixRegionCard,
  eventsOnSixRegionMap,
  offersOnSixRegionMap,
  playOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-003.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: the score at once, and 4 points at the end of the turn",
    story: `
      points:lio:2
      score:0:1
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:4
      escalation:2:1
    `,
  },
  {
    it: "when LIO plays it for points: 3 points at the end of the turn",
    lioPlaysForPoints: true,
    story: `
      score:0:1
      triggerSet:turnEnd
      points:lio:4
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:3
      escalation:2:1
    `,
  },
  {
    it: "when LIO picks it as its lead card: 3 points at the end of the turn",
    lioLeadsWith: true,
    story: `
      score:0:1
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:3
      escalation:2:1
    `,
  },
]);

it("e2-sae-003: from 1 step short, the score wins the game for SAE at once: no points are left for the turn's end", () => {
  const told = atScore(19, () => playOnSixRegionMap(card));
  expect(told).toEqual(storyLines("points:lio:2\n score:19:20"));
});

it("e2-sae-003: a second point in the same country is refused, though it could otherwise go there", () => {
  const offers = offersOnSixRegionMap(card);
  // The first point goes to the first country on offer.
  const again = { kind: "placeInfluence", country: offers[0]!.answers[0]! } as const;
  expect(offers[1]!.accepts(again)).toBe(false);
  const anywhere: unknown = JSON.parse(JSON.stringify(card), (key, value: unknown) =>
    key === "oncePerCountry" ? undefined : value,
  );
  expect(offersOnSixRegionMap(anywhere)[1]!.accepts(again)).toBe(true);
});

it("e2-sae-003: on an era's last turn the points are placed before the regions score, and count in that score", () => {
  // The test's only turn is its era's last one.
  const events = eventsOnSixRegionMap(card);
  const placed = events.findLastIndex((e) => e.kind === "pointsSpent" && e.side === "sae" && e.amount === 4);
  expect(placed).toBeGreaterThan(-1);
  expect(placed).toBeLessThan(events.findIndex((e) => e.kind === "regionScored"));
  const saeScores = (file: unknown) =>
    eventsOnSixRegionMap(file).reduce((sum, e) => sum + (e.kind === "regionScored" ? e.sae : 0), 0);
  const withoutPoints = { ...card, effect: [card.effect[0]] };
  expect(saeScores(card)).toBeGreaterThan(saeScores(withoutPoints));
});

describeOnceOnly("e2-sae-003", "Olympic Summer 2008");
