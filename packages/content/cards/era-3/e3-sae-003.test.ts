// e3-sae-003 Annexation of Crimea 2014: LIO loses 1 influence in Crimea and SAE adds 2 (3 if hollow assurance or
// precedent set is lasting), then SAE gets 2 points for placing influence in Eastern Europe and Central Asia. Hollow
// assurance comes from Budapest Memorandum, when SAE says no; precedent set from Kosovo Declares Independence, when LIO
// recognises Kosovo.
import { expect, it } from "vitest";
import { describeSixRegionCard, offersOnSixRegionMap, withoutSpendLimits } from "../../src/test/playOnSixRegionMap.ts";
import type { EarlierCard } from "../../src/test/playCard.ts";
import card from "./e3-sae-003.json" with { type: "json" };

const CRIMEA = [{ country: "crimea", lio: 1, sae: 0 }];

/** Budapest Memorandum: SAE saying no records "hollow assurance", saying yes records nothing. */
const budapestNo: EarlierCard = { card: "e1-lio-002", yes: { sae: false } };
const budapestYes: EarlierCard = { card: "e1-lio-002", yes: { sae: true } };

/** Kosovo Declares Independence: recognising it records "precedent set", and not recognising it records nothing. */
const kosovoYes: EarlierCard = { card: "e2-neu-007", yes: { lio: true } };
const kosovoNo: EarlierCard = { card: "e2-neu-007", yes: { lio: false } };

/** What the card does, SAE adding `added` in Crimea. */
const annexation = (added: number) => `
  influence:lio:crimea:-1
  influence:sae:crimea:+${added}
  points:sae:2
`;

/**
 * The fall at the turn's end, if there is one: the card moves no Escalation, and each earlier card's turn has already
 * taken a step off.
 */
const fall = (escalation: string | null) => (escalation === null ? "" : `escalation:${escalation}`);

/** SAE plays it. */
const bySae = (added: number, escalation: string | null = "2:1") => `
  points:lio:2
  ${annexation(added)}
  points:lio:2
  points:sae:2
  ${fall(escalation)}
`;

/** LIO plays SAE's card: the event first, then LIO's own points (3 from this card, 2 from a filler after a lead). */
const byLio = (added: number, lioFirst: 3 | 2, escalation = "2:1") => `
  ${annexation(added)}
  points:lio:${lioFirst}
  points:sae:2
  points:lio:2
  points:sae:2
  ${fall(escalation)}
`;

describeSixRegionCard(card, [
  { it: "without hollow assurance or precedent set, SAE adds 2", board: CRIMEA, story: bySae(2) },
  {
    it: "after Budapest Memorandum recorded hollow assurance, SAE adds 3",
    board: CRIMEA,
    before: [budapestNo],
    story: bySae(3, "1:0"),
  },
  {
    it: "after Budapest Memorandum kept its promise, no tag is recorded and SAE adds 2",
    board: CRIMEA,
    before: [budapestYes],
    story: bySae(2, null),
  },
  {
    it: "after Kosovo Declares Independence recorded precedent set, SAE adds 3",
    board: CRIMEA,
    before: [kosovoYes],
    story: bySae(3, "1:0"),
  },
  {
    it: "after LIO did not recognise Kosovo, no precedent is set and SAE adds 2",
    board: CRIMEA,
    before: [kosovoNo],
    story: bySae(2, "1:0"),
  },
  {
    it: "with both hollow assurance and precedent set recorded, SAE adds 3 once",
    board: CRIMEA,
    before: [budapestNo, kosovoYes],
    story: bySae(3, null),
  },
  {
    it: "when LIO has nothing in Crimea, it loses nothing and SAE still adds 2",
    story: `
      points:lio:2
      influence:sae:crimea:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO plays it for points without either tag, SAE adds 2 and gets the same 2 points",
    board: CRIMEA,
    lioPlaysForPoints: true,
    story: byLio(2, 3),
  },
  {
    it: "when LIO picks it as its lead card without either tag, SAE adds 2",
    board: CRIMEA,
    lioLeadsWith: true,
    story: byLio(2, 2),
  },
  {
    it: "when LIO plays it for points after Budapest Memorandum recorded hollow assurance, SAE adds 3",
    board: CRIMEA,
    lioPlaysForPoints: true,
    before: [budapestNo],
    story: byLio(3, 3, "1:0"),
  },
  {
    it: "when LIO plays it for points after Kosovo Declares Independence recorded precedent set, SAE adds 3",
    board: CRIMEA,
    lioPlaysForPoints: true,
    before: [kosovoYes],
    story: byLio(3, 3, "1:0"),
  },
  {
    it: "when LIO plays it for points after not recognising Kosovo, SAE adds 2",
    board: CRIMEA,
    lioPlaysForPoints: true,
    before: [kosovoNo],
    story: byLio(2, 3, "1:0"),
  },
]);

const EASTERN_EUROPE_AND_CENTRAL_ASIA = [
  "estonia",
  "belarus",
  "ukraine",
  "crimea",
  "georgia",
  "azerbaijan",
  "kazakhstan",
  "kyrgyzstan",
  "tajikistan",
];

it("e3-sae-003: SAE's 2 points place influence only in Eastern Europe and Central Asia", () => {
  // LIO stands in Ukraine, so a spend that could do more than place could intervene there.
  const board = [...CRIMEA, { country: "ukraine", lio: 1, sae: 0 }];
  const intervention = { kind: "chooseAction", action: "intervene", country: "ukraine" } as const;
  const offered = (file: unknown) => offersOnSixRegionMap(file, { board }).filter((o) => o.side === "sae");
  const offers = offered(card);
  expect(offers.length).toBeGreaterThan(0);
  for (const offer of offers) {
    for (const answer of offer.answers) expect([...EASTERN_EUROPE_AND_CENTRAL_ASIA, "stop"]).toContain(answer);
    expect(offer.accepts({ kind: "placeInfluence", country: "poland" })).toBe(false);
    expect(offer.accepts(intervention)).toBe(false);
  }
  expect(offers[0]!.accepts({ kind: "placeInfluence", country: "ukraine" })).toBe(true);
  // Without the limit, the same spend reaches Poland.
  expect(offered(withoutSpendLimits(card)).flatMap((offer) => offer.answers)).toContain("poland");
  expect(offered(withoutSpendLimits(card))[0]!.accepts(intervention)).toBe(true);
});
