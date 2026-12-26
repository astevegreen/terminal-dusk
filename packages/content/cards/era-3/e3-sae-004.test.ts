// e3-sae-004 Full-Scale Invasion 2022: Escalation rises by 1, LIO loses 3 influence in Ukraine (or all it has), SAE
// gets 4 points for placing influence in Ukraine, Belarus and Crimea, then LIO may send weapons: yes adds 1 LIO
// influence in Ukraine, no gives LIO 1 point for placing in Europe. Once-only.
import { expect, it } from "vitest";
import { atScore } from "../../src/test/atScore.ts";
import { describeOnceOnly } from "../../src/test/cardEnds.ts";
import { storyLines } from "../../src/test/describeCard.ts";
import {
  describeSixRegionCard,
  offersOnSixRegionMap,
  playOnSixRegionMap,
  withoutSpendLimits,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-004.json" with { type: "json" };

const UKRAINE = [{ country: "ukraine", lio: 4, sae: 0 }];
const WEAPONS = "influence:lio:ukraine:+1";
const EUROPE = "points:lio:1";

/** The card's steps before LIO's answer, LIO losing `lost` in Ukraine. */
const invasion = (lost = 3) => `
  escalation:2:3
  ${lost === 0 ? "" : `influence:lio:ukraine:-${lost}`}
  points:sae:4
`;

/** SAE plays it: the invasion, LIO's answer, then the rest of the turn. */
const war = (answer: string, lost = 3) => `
  points:lio:2
  ${invasion(lost)}
  ${answer}
  points:lio:2
  points:sae:2
  escalation:3:2
`;

describeSixRegionCard(card, [
  { it: "when LIO sends weapons: it adds 1 in Ukraine", board: UKRAINE, yes: { lio: true }, story: war(WEAPONS) },
  { it: "when LIO does not: it gets 1 point", board: UKRAINE, yes: { lio: false }, story: war(EUROPE) },
  {
    it: "when LIO has 2 in Ukraine, it loses those 2",
    board: [{ country: "ukraine", lio: 2, sae: 0 }],
    yes: { lio: true },
    story: war(WEAPONS, 2),
  },
  { it: "when LIO has nothing in Ukraine, the war goes on", yes: { lio: false }, story: war(EUROPE, 0) },
  {
    it: "when LIO plays it for points: the same event, then LIO's own 4 points",
    board: UKRAINE,
    lioPlaysForPoints: true,
    yes: { lio: true },
    story: `
      ${invasion()}
      ${WEAPONS}
      points:lio:4
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "when LIO picks it as its lead card: the same event",
    board: UKRAINE,
    lioLeadsWith: true,
    yes: { lio: false },
    story: `
      ${invasion()}
      ${EUROPE}
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

/**
 * The card with Escalation brought from the turn's 2 to 5 just before its own steps, to show the crisis its first step
 * sets off.
 */
const atFive = { ...card, effect: [{ op: "escalate", by: 3 }, ...card.effect] };

it("e3-sae-004: at Escalation 5 the rise is a crisis for the side that plays it, before any other step", () => {
  expect(playOnSixRegionMap(atFive, { board: UKRAINE, yes: { lio: true }, draw: 3 })).toEqual(
    storyLines(`
      points:lio:2
      escalation:2:5
      escalation:5:6
      draw:sae:3
      crisis:sae:3
      escalation:6:3
      influence:lio:ukraine:-3
      points:sae:4
      ${WEAPONS}
      points:lio:2
      points:sae:2
      escalation:3:2
    `),
  );
});

it("e3-sae-004: a crisis that ends the game comes before any other step: nothing is lost, spent or asked", () => {
  // LIO leads with it, so the crisis is LIO's, 2 steps short of SAE's end of the track.
  const options = { board: UKRAINE, lioLeadsWith: true, draw: 3 } as const;
  expect(atScore(18, () => playOnSixRegionMap(atFive, options))).toEqual(
    storyLines(`
      escalation:2:5
      escalation:5:6
      draw:lio:3
      crisis:lio:3
    `),
  );
  expect(atScore(18, () => offersOnSixRegionMap(atFive, options))).toEqual([]);
});

const INVADED = ["ukraine", "belarus", "crimea"];
const EUROPEAN = ["united-kingdom", "france", "germany", "italy", "poland", "finland", "serbia", "greece"];

it.each([
  ["sae", INVADED, "kazakhstan"],
  ["lio", EUROPEAN, "japan"],
] as const)("e3-sae-004: %s places only where its points are limited to", (side, allowed, elsewhere) => {
  const board = [...UKRAINE, { country: "japan", lio: 1, sae: 0 }, { country: "germany", lio: 1, sae: 0 }];
  const offered = (file: unknown) =>
    offersOnSixRegionMap(file, { board, yes: { lio: false } }).filter((offer) => offer.side === side);
  const offers = offered(card);
  expect(offers.length).toBeGreaterThan(0);
  for (const offer of offers) {
    for (const answer of offer.answers) expect([...allowed, "stop"]).toContain(answer);
    expect(offer.accepts({ kind: "placeInfluence", country: elsewhere })).toBe(false);
  }
  // Without the limit, the same spend reaches there.
  expect(offered(withoutSpendLimits(card)).flatMap((offer) => offer.answers)).toContain(elsewhere);
});

it("e3-sae-004: LIO's point for Europe only places influence", () => {
  // SAE stands in Serbia, so a spend that could do more than place could intervene there.
  const board = [...UKRAINE, { country: "serbia", lio: 0, sae: 1 }];
  const intervention = { kind: "chooseAction", action: "intervene", country: "serbia" } as const;
  const offer = (file: unknown) =>
    offersOnSixRegionMap(file, { board, yes: { lio: false } }).find((o) => o.side === "lio")!;
  expect(offer(card).answers).toContain("serbia");
  expect(offer(card).accepts(intervention)).toBe(false);
  expect(offer(withoutSpendLimits(card)).accepts(intervention)).toBe(true);
});

it("e3-sae-004: SAE's 4 points only place influence", () => {
  // LIO stands in Belarus. Two earlier turns that leave these countries alone bring Escalation from 2 to 0, so the card's
  // rise still leaves Eastern Europe open to interventions.
  const board = [...UKRAINE, { country: "belarus", lio: 1, sae: 0 }];
  const before = ["e2-neu-010", "e2-lio-006"].map((id) => ({ card: id, yes: { sae: false } }) as const);
  const intervention = { kind: "chooseAction", action: "intervene", country: "belarus" } as const;
  const offer = (file: unknown) =>
    offersOnSixRegionMap(file, { board, before, yes: { lio: false } }).find((o) => o.side === "sae")!;
  expect(offer(card).answers).toContain("belarus");
  expect(offer(card).accepts(intervention)).toBe(false);
  expect(offer(withoutSpendLimits(card)).accepts(intervention)).toBe(true);
});

describeOnceOnly("e3-sae-004", "Full-Scale Invasion 2022", { lio: true });
