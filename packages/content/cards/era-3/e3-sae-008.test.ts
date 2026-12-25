// e3-sae-008 Syrian Intervention 2015: records proxy war, SAE adds 3 influence in Syria, then gets 1 point for placing
// influence in the Middle East and North Africa. The influence shows on the six-region map, where Syria is.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import fall from "./e3-lio-013.json" with { type: "json" };
import card from "./e3-sae-008.json" with { type: "json" };

/** The card's three steps. */
const INTERVENTION = `
  lasting:proxy war
  influence:sae:syria:+3
  points:sae:1
`;

/** LIO plays it, for points or as its lead card: the event, the lead card's or its own points, then the turn. */
const byLio = (lios: number) => `
  ${INTERVENTION}
  points:lio:${lios}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: proxy war, 3 influence in Syria and 1 point",
    story: `
      points:lio:2
      ${INTERVENTION}
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  { it: "when LIO plays it for points, the event is the same", lioPlaysForPoints: true, story: byLio(3) },
  { it: "when LIO picks it as its lead card, the event is the same", lioLeadsWith: true, story: byLio(2) },
]);

it("e3-sae-008: proxy war lasts, so Fall of the Assad Regime still reads it two turns later", () => {
  // Migration Crises' turn lies between; it reads the tag too and leaves it in place.
  const before = ["e3-sae-008", { card: "e3-neu-004", yes: { lio: true } }] as const;
  const story = playOnSixRegionMap(fall, { before, yes: { sae: true } });
  // The card's own point line comes right after its 3 influence: 2 with the tag, 1 without.
  expect(story[story.indexOf("influence:lio:syria:+3") + 1]).toBe("points:lio:2");
});

it("e3-sae-008: its point places only in the Middle East and North Africa", () => {
  // SAE stands in Poland and in Iran, so without the limit it could place in either.
  const board = [
    { country: "poland", lio: 0, sae: 1 },
    { country: "iran", lio: 0, sae: 1 },
  ];
  const point = (file: unknown) => offersOnSixRegionMap(file, { board }).find((offer) => offer.side === "sae")!;
  const outside = { kind: "placeInfluence", country: "poland" } as const;
  // The same card without its region, to show what the limit closes.
  const anywhere = JSON.parse(JSON.stringify(card), (key, value: unknown) => (key === "in" ? undefined : value));
  expect(point(anywhere).accepts(outside)).toBe(true);
  expect(point(card).accepts(outside)).toBe(false);
  expect(point(card).accepts({ kind: "placeInfluence", country: "iran" })).toBe(true);
});
