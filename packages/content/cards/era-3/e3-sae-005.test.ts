// e3-sae-005 The Leaks 2010-13: LIO chooses whether to rein in its surveillance. Yes: SAE gets 2 points that only
// place influence. No: SAE sees LIO's hand, LIO loses 1 influence in Germany, and SAE adds 2 in Brazil.
import { eventsFor } from "@terminal-dusk/engine";
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import {
  describeSixRegionCard,
  eventsOnSixRegionMap,
  offersOnSixRegionMap,
} from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-005.json" with { type: "json" };

const GERMANY = [{ country: "germany", lio: 3, sae: 0 }];
const EXPOSED = `
  reveal:lio
  influence:lio:germany:-1
  influence:sae:brazil:+2
`;

/** SAE plays it, after LIO's first play. */
const leaks = (answered: string) => `
  points:lio:2
  ${answered}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** LIO plays it for points, and answers about its own surveillance. */
const ownPlay = (answered: string) => `
  ${answered}
  points:lio:1
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when LIO reins it in: SAE gets 2 points", board: GERMANY, yes: { lio: true }, story: leaks("points:sae:2") },
  {
    it: "when LIO does not: SAE sees LIO's hand, LIO loses 1 in Germany and SAE adds 2 in Brazil",
    board: GERMANY,
    yes: { lio: false },
    story: leaks(EXPOSED),
  },
  {
    it: "when LIO does not and has nothing in Germany: it loses nothing, and the rest happens",
    yes: { lio: false },
    story: leaks(`
      reveal:lio
      influence:sae:brazil:+2
    `),
  },
  {
    it: "when LIO plays it for points and reins it in",
    lioPlaysForPoints: true,
    board: GERMANY,
    yes: { lio: true },
    story: ownPlay("points:sae:2"),
  },
  {
    it: "when LIO plays it for points and does not: its own hand is shown",
    lioPlaysForPoints: true,
    board: GERMANY,
    yes: { lio: false },
    story: ownPlay(EXPOSED),
  },
  {
    it: "when LIO picks it as its lead card and does not rein it in",
    lioLeadsWith: true,
    board: GERMANY,
    yes: { lio: false },
    story: `
      ${EXPOSED}
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describe("e3-sae-005 The Leaks: who sees LIO's hand", () => {
  const shown = (events: readonly GameEvent[]) =>
    events.filter((e) => e.kind === "handRevealed" || e.kind === "handRevealedHidden");
  const ways = [{}, { lioPlaysForPoints: true }, { lioLeadsWith: true }] as const;

  it.each(ways)("on no, only SAE sees the cards, and the others only how many (%o)", (way) => {
    const events = eventsOnSixRegionMap(card, { ...way, board: GERMANY, yes: { lio: false } });
    const [seen, ...more] = shown(eventsFor(events, "sae"));
    expect(more).toEqual([]);
    if (seen?.kind !== "handRevealed") throw new Error("SAE was not shown the hand");
    expect(seen.side).toBe("lio");
    expect(seen.cards.length).toBeGreaterThan(0);
    const hidden = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: seen.cards.length };
    for (const viewer of ["lio", "spectator"] as const) expect(shown(eventsFor(events, viewer))).toEqual([hidden]);
  });

  it.each(ways)("on yes, nobody is shown a hand (%o)", (way) => {
    const events = eventsOnSixRegionMap(card, { ...way, board: GERMANY, yes: { lio: true } });
    expect(shown(events)).toEqual([]);
  });
});

it("e3-sae-005: SAE's 2 points on a yes only place influence", () => {
  const offers = offersOnSixRegionMap(card, { board: GERMANY, yes: { lio: true } });
  expect(offers.map((offer) => offer.side)).toEqual(["sae", "sae"]);
  for (const { answers } of offers) {
    expect(answers.filter((answer) => /^(?:place|realign|intervene)/.test(answer))).toEqual([]);
  }
});

it("e3-sae-005 is an SAE Ops 1 card, named with its years", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 1, "The Leaks 2010-13"]);
});
