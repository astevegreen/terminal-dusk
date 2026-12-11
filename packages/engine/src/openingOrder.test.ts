// #1097: after the opening's bid (docs/design/core-loop.md, "Before turn 1: the opening"; owner, 11 Dec 2026), the side
// with the higher bid chooses whether it places its opening influence first or second. One pending openingOrder
// decision for the winner (hard rule 4), told to everyone, then the placements in that order, then turn 1.
import { describe, expect, it } from "vitest";
import { apply, legalAnswers, pendingFor, viewFor } from "./index.ts";
import type { Answer, AnswerValue, GameEvent, GameState, MapOpening, Side } from "./index.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { accepted, applied, ruleset, startGame } from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";

/** Made up: LIO may place in alpha and bravo, SAE in delta and echo; 2 influence each. */
const OPENING: MapOpening = { influence: 2, countries: { lio: ["alpha", "bravo"], sae: ["delta", "echo"] } };
const start = (): GameState => deepFreeze(startGame(2, 1, ruleset, mapSetup({ ...testMap(), opening: OPENING })));

function answer(state: GameState, side: Side, value: AnswerValue): Answer {
  const d = pendingFor(state, side);
  if (!d) throw new Error(`no decision for ${side}`);
  return { decisionId: d.id, side, value };
}

/** Both sides bid, LIO first: the state after the reveal. */
function revealed(lio: number, sae: number): GameState {
  const s = start();
  const half = accepted(s, answer(s, "lio", { kind: "bidContingency", value: lio }));
  return accepted(half, answer(half, "sae", { kind: "bidContingency", value: sae }));
}
const choose = (state: GameState, side: Side, place: "first" | "second") =>
  applied(state, answer(state, side, { kind: "openingOrder", place }));

/** Answers every opening placement with the side's first country; the sides in the order they placed. */
function placeAll(state: GameState): { state: GameState; placers: Side[] } {
  const placers: Side[] = [];
  let s = state;
  while (s.public.opening !== undefined) {
    const d = s.public.pending[0]!;
    expect(d.kind).toBe("placeInfluence");
    if (placers.at(-1) !== d.side) placers.push(d.side);
    s = accepted(s, answer(s, d.side, legalAnswers(ruleset, s, d.side)[0]!));
  }
  return { state: s, placers };
}

describe("the winner's choice of order (#1097)", () => {
  it.each([
    ["lio", 6, 1],
    ["sae", 1, 6],
  ] as const)("after the reveal, %s (the higher bid) alone is asked: first or second", (winner, lio, sae) => {
    const state = revealed(lio, sae);
    expect(state.public.pending).toEqual([
      expect.objectContaining({ side: winner, kind: "openingOrder", options: {} }),
    ]);
    expect(legalAnswers(ruleset, state, winner)).toEqual([
      { kind: "openingOrder", place: "first" },
      { kind: "openingOrder", place: "second" },
    ]);
    expect(pendingFor(state, winner === "lio" ? "sae" : "lio")).toBeNull();
    expect(state.public.opening?.winner).toBe(winner);
    expect(state.public.opening?.first).toBeUndefined();
  });
  it("the loser cannot answer it", () => {
    const state = revealed(6, 1);
    const d = state.public.pending[0]!;
    const r = apply(ruleset, state, { decisionId: d.id, side: "sae", value: { kind: "openingOrder", place: "first" } });
    expect(r.ok).toBe(false);
  });
  it("the choice is public: an event names the winner and the side that places first, and every view shows it", () => {
    const { state, events } = choose(revealed(1, 6), "sae", "first");
    expect(events).toEqual([{ kind: "openingOrderChosen", visibility: "public", side: "sae", first: "sae" }]);
    expect(state.public.opening?.first).toBe("sae");
    for (const viewer of ["lio", "sae", "spectator"] as const)
      expect(viewFor(state, viewer).public.opening?.first).toBe("sae");
  });
  it.each([
    ["lio", 6, 1, "first", ["lio", "sae"]],
    ["lio", 6, 1, "second", ["sae", "lio"]],
    ["sae", 1, 6, "first", ["sae", "lio"]],
    ["sae", 1, 6, "second", ["lio", "sae"]],
  ] as const)("%s chooses %s, %s: the sides place in that order, then turn 1 starts", (winner, lio, sae, at, order) => {
    const { state } = choose(revealed(lio, sae), winner, at);
    expect(state.public.pending[0]).toMatchObject({ side: order[0], kind: "placeInfluence", options: { points: 2 } });
    const done = placeAll(state);
    expect(done.placers).toEqual(order);
    expect(done.state.public.turn).toBe(1);
    expect(done.state.public.pending.map((d) => d.kind)).toEqual(["chooseCard", "chooseCard"]);
  });
  it("the winner placing first: its last influence hands over to the loser, who places the full amount", () => {
    let { state } = choose(revealed(6, 1), "lio", "first");
    state = accepted(state, answer(state, "lio", { kind: "placeInfluence", country: "alpha" }));
    const { state: next, events } = applied(state, answer(state, "lio", { kind: "placeInfluence", country: "bravo" }));
    expect(events).toEqual([
      { kind: "influencePlaced", visibility: "public", side: "lio", country: "bravo", cost: 1 },
    ] satisfies GameEvent[]);
    expect(next.public.pending).toEqual([
      expect.objectContaining({
        side: "sae",
        kind: "placeInfluence",
        options: { points: 2, countries: ["delta", "echo"] },
      }),
    ]);
  });
});
