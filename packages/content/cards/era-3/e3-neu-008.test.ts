// e3-neu-008 Tariff Shock 2025: LIO gets 2 points to use on one action and loses 1 influence in Mexico, then SAE
// chooses whether to hold back its magnets. Yes: the score moves 1 towards SAE. No: SAE gets 1 point to use. No draw.
import { expect, it } from "vitest";
import {
  describeSixRegionCard,
  eventsOnSixRegionMap,
  offersOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-008.json" with { type: "json" };

const MEXICO = [{ country: "mexico", lio: 2, sae: 0 }];
const LOST = "influence:lio:mexico:-1";
const MAGNETS = "score:0:1";
const SELLING = "points:sae:1";

/** LIO plays it, as the turn's first play. */
const byLio = (lost: string, answered: string) => `
  points:lio:2
  ${lost}
  ${answered}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** SAE plays it, after LIO's first play: LIO's 2 points come all the same. */
const bySae = (answered: string) => `
  points:lio:2
  points:lio:2
  ${LOST}
  ${answered}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when SAE holds back the magnets", board: MEXICO, yes: { sae: true }, story: byLio(LOST, MAGNETS) },
  { it: "when SAE keeps selling", board: MEXICO, yes: { sae: false }, story: byLio(LOST, SELLING) },
  {
    it: "when LIO has nothing in Mexico, it loses nothing and SAE still chooses",
    yes: { sae: true },
    story: byLio("", MAGNETS),
  },
  {
    it: "when SAE plays it and holds back the magnets",
    playedBy: "sae",
    board: MEXICO,
    yes: { sae: true },
    story: bySae(MAGNETS),
  },
  {
    it: "when SAE plays it and keeps selling",
    playedBy: "sae",
    board: MEXICO,
    yes: { sae: false },
    story: bySae(SELLING),
  },
]);

it("e3-neu-008: LIO's 2 points and SAE's 1 are to use, so both open the action menu", () => {
  // SAE holds 1 in Poland and LIO 1 is left in Mexico, so each side has a country to intervene in.
  const board = [...MEXICO, { country: "poland", lio: 0, sae: 1 }];
  const offers = offersOnSixRegionMap(card, { board, yes: { sae: false } });
  const menus = offers.filter((offer) => offer.answers.includes("place"));
  expect(menus.map((offer) => offer.side)).toEqual(["lio", "sae"]);
  expect(menus[0]!.answers).toContain("intervene poland");
  expect(menus[1]!.answers).toContain("intervene mexico");
});

it("e3-neu-008 has no draw left: nothing is drawn whoever plays it and whatever SAE answers", () => {
  expect(JSON.stringify(card.effect)).not.toContain("drawContingency");
  for (const playedBy of ["lio", "sae"] as const) {
    for (const sae of [true, false]) {
      const events = eventsOnSixRegionMap(card, { playedBy, yes: { sae }, resilient: true });
      expect(events.filter((e) => e.kind === "contingencyDrawn" || e.kind === "abilityRedraw")).toEqual([]);
    }
  }
});

it("e3-neu-008 is a neutral Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "Tariff Shock 2025"]);
});
