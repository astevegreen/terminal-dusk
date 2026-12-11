// #1073: the opening before turn 1 (docs/design/core-loop.md, "Before turn 1: the opening"; owner, 11 Dec 2026). Each
// side secretly bids a card from its own Contingency deck; the higher number wins and both cards are set aside as
// drawn cards are; a tie bids again, the ordinary reshuffle applying. The winner chooses whether it places first or
// second (#1097); each side places its opening influence in the open: 1 point per influence, only in the side's own
// list, control allowed. Then turn 1 starts with the refill. The lists and the amount are the map's data (made up here, on the test map); a map without
// them has no opening.
import { describe, expect, it } from "vitest";
import { apply, createGame, legalAnswers, pendingFor, viewFor } from "./index.ts";
import type { Answer, AnswerValue, GameEvent, GameState, MapOpening, Setup, SetupMap, Side } from "./index.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { accepted, applied, ruleset, startGame } from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";

/** Made up: LIO may place in alpha, bravo and foxtrot, SAE in delta and echo; 3 influence each. */
const OPENING: MapOpening = { influence: 3, countries: { lio: ["alpha", "bravo", "foxtrot"], sae: ["delta", "echo"] } };
const openingMap = (opening: unknown = OPENING): SetupMap => ({ ...testMap(), opening: opening as MapOpening });
const openingSetup = (opening: unknown = OPENING): Setup => mapSetup(openingMap(opening));
const start = (setup: Setup = openingSetup()): GameState => deepFreeze(startGame(2, 1, ruleset, setup));

/** `side`'s answer `value` to its open decision. */
function answer(state: GameState, side: Side, value: AnswerValue): Answer {
  const d = pendingFor(state, side);
  if (!d) throw new Error(`no decision for ${side}`);
  return { decisionId: d.id, side, value };
}
const bid = (state: GameState, side: Side, value: number) => answer(state, side, { kind: "bidContingency", value });
const place = (state: GameState, side: Side, country: string) =>
  answer(state, side, { kind: "placeInfluence", country });
const order = (state: GameState, side: Side, at: "first" | "second") =>
  answer(state, side, { kind: "openingOrder", place: at });

/** Both sides bid, LIO first; the events of the reveal. */
function bids(state: GameState, lio: number, sae: number): { state: GameState; events: GameEvent[] } {
  const half = accepted(state, bid(state, "lio", lio));
  return applied(half, bid(half, "sae", sae));
}

/** Both sides bid, then the winner places second (#1097), so the loser places first: the state after. */
function bidsLoserFirst(state: GameState, lio: number, sae: number): { state: GameState } {
  const revealed = bids(state, lio, sae).state;
  const winner: Side = lio > sae ? "lio" : "sae";
  return { state: accepted(revealed, order(revealed, winner, "second")) };
}
const influenceIn = (state: GameState, country: string) => state.public.influence?.find((e) => e.country === country);

describe("a map without an opening", () => {
  it("starts on turn 1's opening card picks, as before", () => {
    const s = startGame(2, 1, ruleset, mapSetup());
    expect(s.public.opening).toBeUndefined();
    expect(s.public.pending.map((d) => d.kind)).toEqual(["chooseCard", "chooseCard"]);
  });
});

describe("the bid: simultaneous and secret", () => {
  it("a game whose map has an opening starts on a bidContingency pair, before turn 1's refill", () => {
    const s = start();
    expect(s.public.pending.map((d) => [d.side, d.kind, d.options])).toEqual([
      ["lio", "bidContingency", { from: "contingency" }],
      ["sae", "bidContingency", { from: "contingency" }],
    ]);
    expect(s.public.pending[0]?.simultaneousGroup).toBeDefined();
    expect(s.public.pending[1]?.simultaneousGroup).toBe(s.public.pending[0]?.simultaneousGroup);
    expect(s.public.opening).toEqual(OPENING);
    expect(s.public.turn).toBe(1);
  });
  it("the legal bids are the numbers left in the side's own deck, each once, lowest first", () => {
    const setup = { ...openingSetup(), contingency: { lio: [4, 2, 2, 6], sae: [1, 2, 3], world: [1, 2, 3] } };
    const s = start(setup);
    expect(legalAnswers(ruleset, s, "lio")).toEqual([2, 4, 6].map((value) => ({ kind: "bidContingency", value })));
    expect(legalAnswers(ruleset, s, "sae")).toEqual([1, 2, 3].map((value) => ({ kind: "bidContingency", value })));
  });
  it("a bid not left in the deck is refused", () => {
    const setup = { ...openingSetup(), contingency: { lio: [1, 2, 3], sae: [1, 2, 3], world: [1, 2, 3] } };
    const r = apply(ruleset, start(setup), bid(start(setup), "lio", 6));
    expect(r.ok ? "ok" : r.error.code).toBe("illegalAnswer");
  });
  it("leaks nothing: the rival's view is the same whichever number a side bid, and its deck is unchanged", () => {
    for (const side of ["lio", "sae"] as const) {
      const rival: Side = side === "lio" ? "sae" : "lio";
      const s = start();
      const low = accepted(s, bid(s, side, 1));
      const high = accepted(s, bid(s, side, 6));
      expect(viewFor(low, rival)).toEqual(viewFor(high, rival));
      expect(viewFor(low, "spectator")).toEqual(viewFor(high, "spectator"));
      expect(low.public.contingency).toEqual(s.public.contingency);
      expect(low.secret.contingency).toEqual(s.secret.contingency);
      expect(low.private[side].picks).toHaveLength(1);
    }
  });
  it("no event goes out until both bids are in", () => {
    const s = start();
    expect(applied(s, bid(s, "sae", 5)).events).toEqual([]);
  });
});

describe("the reveal", () => {
  it("names both bids and the winner, and sets both cards aside as drawn cards are", () => {
    const s = start();
    const { state, events } = bids(s, 2, 5);
    expect(events[0]).toEqual({ kind: "openingBid", visibility: "public", lio: 2, sae: 5, winner: "sae" });
    expect(state.public.contingency.lio.left).toEqual([1, 3, 4, 5, 6]);
    expect(state.public.contingency.sae.left).toEqual([1, 2, 3, 4, 6]);
    expect(state.secret.contingency.lio).toEqual(s.secret.contingency.lio.filter((n) => n !== 2));
    expect(state.secret.contingency.sae).toEqual(s.secret.contingency.sae.filter((n) => n !== 5));
    expect(state.public.opening?.winner).toBe("sae");
  });
  it("a tie bids again: a new pair, both cards set aside, no winner yet", () => {
    const s = start();
    const { state, events } = bids(s, 4, 4);
    expect(events).toEqual([{ kind: "openingBid", visibility: "public", lio: 4, sae: 4, winner: null }]);
    expect(state.public.pending.map((d) => d.kind)).toEqual(["bidContingency", "bidContingency"]);
    expect(state.public.pending[0]?.simultaneousGroup).not.toBe(s.public.pending[0]?.simultaneousGroup);
    expect(state.public.opening?.winner).toBeUndefined();
    expect(legalAnswers(ruleset, state, "lio").map((a) => ("value" in a ? a.value : 0))).toEqual([1, 2, 3, 5, 6]);
  });
  it("the ordinary reshuffle applies: a bid that leaves two cards in a deck rebuilds it at once", () => {
    let s = start();
    for (const n of [6, 5, 4]) s = bids(s, n, n).state;
    expect(s.public.contingency.lio.left).toEqual([1, 2, 3]);
    const { state, events } = bids(s, 3, 3);
    expect(events.map((e) => (e.kind === "contingencyDeckReshuffled" ? e.deck : e.kind))).toEqual([
      "openingBid",
      "lio",
      "sae",
    ]);
    for (const side of ["lio", "sae"] as const) {
      expect(state.public.contingency[side].left).toEqual([1, 2, 3, 4, 5, 6]);
      expect([...state.secret.contingency[side]].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
    }
    expect(state.public.pending.map((d) => d.kind)).toEqual(["bidContingency", "bidContingency"]);
  });
});

describe("placing, the winner having chosen to place second", () => {
  it("the loser places first, one influence a decision, with the amount and its own list", () => {
    const { state } = bidsLoserFirst(start(), 6, 1);
    expect(state.public.pending).toEqual([
      expect.objectContaining({
        side: "sae",
        kind: "placeInfluence",
        options: { points: 3, countries: ["delta", "echo"] },
      }),
    ]);
    expect(legalAnswers(ruleset, state, "sae")).toEqual([
      { kind: "placeInfluence", country: "delta" },
      { kind: "placeInfluence", country: "echo" },
    ]);
    expect(pendingFor(state, "lio")).toBeNull();
  });
  it("a country off the side's list is refused, even one it could reach in play", () => {
    const { state } = bidsLoserFirst(start(), 6, 1);
    const r = apply(ruleset, state, place(state, "sae", "charlie"));
    expect(r.ok ? "ok" : r.error.code).toBe("illegalAnswer");
  });
  it("each influence costs 1 and goes on top of the fixed start, in the open", () => {
    const { state } = bidsLoserFirst(start(), 6, 1);
    const { state: next, events } = applied(state, place(state, "sae", "echo"));
    expect(events).toEqual([{ kind: "influencePlaced", visibility: "public", side: "sae", country: "echo", cost: 1 }]);
    expect(influenceIn(next, "echo")).toEqual({ country: "echo", lio: 0, sae: 4 });
    expect(next.public.pending[0]?.options).toEqual({ points: 2, countries: ["delta", "echo"] });
  });
  it("every point must be spent: there is no other answer while a point is left", () => {
    const { state } = bidsLoserFirst(start(), 6, 1);
    const r = apply(ruleset, state, answer(state, "sae", { kind: "pass" }));
    expect(r.ok ? "ok" : r.error.code).toBe("illegalAnswer");
  });
  it("control is allowed, and costs no more than 1 in a country the side already controls", () => {
    let { state } = bidsLoserFirst(start(), 1, 6);
    for (let i = 0; i < 3; i++) state = accepted(state, place(state, "lio", "bravo"));
    expect(influenceIn(state, "bravo")).toEqual({ country: "bravo", lio: 3, sae: 0 });
    expect(state.public.pending[0]).toMatchObject({ side: "sae", kind: "placeInfluence" });
  });
  it("then the winner places, having seen the loser's placements, and then turn 1 starts with the refill", () => {
    let { state } = bidsLoserFirst(start(), 6, 1);
    for (const c of ["delta", "delta", "echo"]) state = accepted(state, place(state, "sae", c));
    expect(state.public.pending[0]).toMatchObject({ side: "lio", options: { points: 3 } });
    let last: GameEvent[] = [];
    for (const c of ["alpha", "foxtrot", "foxtrot"]) ({ state, events: last } = applied(state, place(state, "lio", c)));
    expect(state.public.opening).toBeUndefined();
    expect(state.public.turn).toBe(1);
    expect(state.public.pending.map((d) => d.kind)).toEqual(["chooseCard", "chooseCard"]);
    expect(influenceIn(state, "foxtrot")).toEqual({ country: "foxtrot", lio: 2, sae: 0 });
    expect(influenceIn(state, "delta")).toEqual({ country: "delta", lio: 0, sae: 2 });
    expect(last[0]).toMatchObject({ kind: "influencePlaced", side: "lio", country: "foxtrot" });
  });
});

describe("the map's opening is checked", () => {
  const refused = (opening: unknown) => {
    const r = createGame(ruleset, openingSetup(opening), "seed-1");
    return r.ok ? "ok" : r.error.code;
  };
  it.each([
    ["an unknown country", { influence: 3, countries: { lio: ["alpha", "zulu"], sae: ["echo"] } }],
    ["a country listed twice", { influence: 3, countries: { lio: ["alpha", "alpha"], sae: ["echo"] } }],
    ["a country on both lists", { influence: 3, countries: { lio: ["alpha", "echo"], sae: ["echo"] } }],
    ["an empty list", { influence: 3, countries: { lio: [], sae: ["echo"] } }],
    ["no influence", { influence: 0, countries: { lio: ["alpha"], sae: ["echo"] } }],
    ["a fraction of influence", { influence: 1.5, countries: { lio: ["alpha"], sae: ["echo"] } }],
    ["a missing side", { influence: 3, countries: { lio: ["alpha"] } }],
    ["not an object", 7],
  ])("refuses %s", (_, opening) => {
    expect(refused(opening)).toBe("invalidSetup");
  });
  it("accepts a good one", () => {
    expect(refused(OPENING)).toBe("ok");
  });
  it("refuses LIO and SAE decks with only one number between them, where every bid would tie for ever", () => {
    const one = openingSetup();
    const sameNumber = { ...one, contingency: { ...one.contingency, lio: [3, 3, 3, 3], sae: [3, 3, 3, 3] } };
    const made = createGame(ruleset, sameNumber, "seed-1");
    expect(made.ok ? "ok" : made.error.code).toBe("invalidSetup");
    const withoutOpening = { ...sameNumber, map: testMap() };
    expect(createGame(ruleset, withoutOpening, "seed-1").ok).toBe(true);
  });
});
