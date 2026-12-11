// Property test (#1073): in random openings, whatever the bids and placements, (1) a bid answered first changes
// nothing its rival can see and sends no event, (2) a tie bids again and the ordinary reshuffle keeps every deck at 3
// or more cards, (3) the winner chooses to place first or second (#1097) and the sides place in that order, each exactly
// the amount, only in its own list, and (4) turn 1 then starts on its opening card picks with the opening gone. Built on the test map with made-up lists.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { legalAnswers, pendingFor, viewFor } from "./index.ts";
import type { GameEvent, GameState, MapOpening, Side } from "./index.ts";
import { applied, ruleset, startGame } from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";

const OPENING: MapOpening = { influence: 4, countries: { lio: ["alpha", "bravo", "foxtrot"], sae: ["delta", "echo"] } };
const start = (): GameState => startGame(2, 1, ruleset, mapSetup({ ...testMap(), opening: OPENING }));
const total = (state: GameState, side: Side): number =>
  (state.public.influence ?? [])
    .filter((e) => OPENING.countries[side].includes(e.country))
    .reduce((n, e) => n + e[side], 0);
const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");
type Bid = Extract<GameEvent, { kind: "openingBid" }>;

/** The side that bid higher, or null on a tie. */
function higher(bid: Bid): Side | null {
  if (bid.lio === bid.sae) return null;
  return bid.lio > bid.sae ? "lio" : "sae";
}

/** The answer at index `pick` (wrapped) of `side`'s legal answers. */
function answerAt(state: GameState, side: Side, pick: number) {
  const legal = legalAnswers(ruleset, state, side);
  return { decisionId: pendingFor(state, side)!.id, side, value: legal[pick % legal.length]! };
}

/**
 * One round of bids, `first` answering first: its answer sends nothing and changes nothing its rival sees; the reveal
 * names the higher bid; no deck is left with fewer than 3 cards. Returns the state after and the winner.
 */
function bidRound(state: GameState, first: Side, picks: [number, number]): { state: GameState; winner: Side | null } {
  const rival = other(first);
  const seen = viewFor(state, rival);
  const half = applied(state, answerAt(state, first, picks[0]));
  expect(half.events).toEqual([]);
  expect(viewFor(half.state, rival).public.contingency).toEqual(seen.public.contingency);
  expect(viewFor(half.state, rival).mine).toEqual(seen.mine);
  const { state: after, events } = applied(half.state, answerAt(half.state, rival, picks[1]));
  const bid = events.find((e): e is Bid => e.kind === "openingBid")!;
  for (const deck of ["lio", "sae"] as const) expect(after.secret.contingency[deck].length).toBeGreaterThan(2);
  expect(after.public.opening?.winner ?? null).toBe(higher(bid));
  return { state: after, winner: higher(bid) };
}

/**
 * Plays a whole opening from `picks` (wrapped); returns the end state, the winner, the side the winner chose to place
 * first, and the sides in placing order.
 */
function playOpening(picks: number[], first: Side) {
  let state = start();
  let winner: Side | null = null;
  let chosenFirst: Side | null = null;
  const placers: Side[] = [];
  let i = 0;
  const next = () => picks[i++ % picks.length]!;
  while (state.public.opening !== undefined && i < 2000) {
    if (state.public.pending.length === 2) {
      ({ state, winner } = bidRound(state, first, [next(), next()]));
      continue;
    }
    const { side, kind } = state.public.pending[0]!;
    if (kind === "openingOrder") {
      const value = answerAt(state, side, next());
      if (value.value.kind === "openingOrder") chosenFirst = value.value.place === "first" ? side : other(side);
      state = applied(state, value).state;
      continue;
    }
    if (placers.at(-1) !== side) placers.push(side);
    state = applied(state, answerAt(state, side, next())).state;
  }
  return { state, winner, chosenFirst, placers };
}

describe("the opening, in random games", () => {
  it("keeps bids secret, ends ties, and the sides place the amount in their own lists in the winner's order", () => {
    const before = { lio: total(start(), "lio"), sae: total(start(), "sae") };
    fc.assert(
      fc.property(fc.array(fc.nat(20), { minLength: 80, maxLength: 80 }), fc.boolean(), (picks, saeFirst) => {
        const { state, winner, chosenFirst, placers } = playOpening(picks, saeFirst ? "sae" : "lio");
        expect(state.public.opening).toBeUndefined();
        expect(winner).not.toBeNull();
        expect(chosenFirst).not.toBeNull();
        expect(placers).toEqual([chosenFirst, other(chosenFirst!)]);
        for (const side of ["lio", "sae"] as const) expect(total(state, side) - before[side]).toBe(OPENING.influence);
        expect(state.public.pending.map((d) => d.kind)).toEqual(["chooseCard", "chooseCard"]);
      }),
      { numRuns: 200 },
    );
  });
});
