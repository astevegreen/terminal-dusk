// e3-sae-002 Belt and Road 2013: SAE adds 1 influence in Kazakhstan, then gets 2 points that only place influence, at
// most 1 in each country, at no added cost where LIO is in control. Nobody chooses anything, whoever plays it.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import {
  describeSixRegionCard,
  eventsOnSixRegionMap,
  offersOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-002.json" with { type: "json" };

/** LIO holds as much as each country's stability (3), and SAE nothing: LIO is in control of both. */
const CONTROLLED = ["estonia", "belarus"].map((country) => ({ country, lio: 3, sae: 0 }));
const placing = (country: string) => ({ kind: "placeInfluence", country }) as const;

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: 1 in Kazakhstan, then 2 points",
    story: `
      points:lio:2
      influence:sae:kazakhstan:+1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO plays it for points: SAE gets the same, still 2 points",
    lioPlaysForPoints: true,
    story: `
      influence:sae:kazakhstan:+1
      points:sae:2
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO picks it as its lead card: SAE gets the same, still 2 points",
    lioLeadsWith: true,
    story: `
      influence:sae:kazakhstan:+1
      points:sae:2
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describe("e3-sae-002 Belt and Road: the 2 points", () => {
  const placedBySae = (events: readonly GameEvent[]) =>
    events.flatMap((e) => (e.kind === "influencePlaced" && e.side === "sae" ? [[e.country, e.cost]] : []));

  it("place influence at a cost of 1 where LIO is in control, so both go into LIO's countries", () => {
    const events = eventsOnSixRegionMap(card, { board: CONTROLLED });
    // The first two placements are the card's; any later ones are from SAE's next play.
    expect(placedBySae(events).slice(0, 2)).toEqual([
      ["estonia", 1],
      ["belarus", 1],
    ]);
  });

  it("go into 2 countries at most: a second one in the same country is refused", () => {
    const offers = offersOnSixRegionMap(card, { board: CONTROLLED });
    expect(offers.map((offer) => offer.side)).toEqual(["sae", "sae"]);
    const [first, second] = offers;
    expect(first!.accepts(placing("estonia"))).toBe(true);
    expect(second!.answers).not.toContain("estonia");
    expect(second!.accepts(placing("estonia"))).toBe(false);
    expect(second!.accepts(placing("belarus"))).toBe(true);
  });

  it("only place influence: no intervention and no realignment", () => {
    for (const { answers } of offersOnSixRegionMap(card, { board: CONTROLLED })) {
      expect(answers.filter((answer) => /^(?:place|realign|intervene)/.test(answer))).toEqual([]);
    }
  });
});

it("e3-sae-002 is an SAE Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 3, "Belt and Road 2013"]);
});
