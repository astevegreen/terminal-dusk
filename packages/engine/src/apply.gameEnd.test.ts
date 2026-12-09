// A game ended by a resignation or a time-out ends every modifier and trigger still in force, as a game won at the
// score track's end does (#910): nothing a card leaves behind lasts past the game's end (#89, #90), so the final
// state, the frames made from it, the stored match and its replay agree however the game ended. Who wins, and why,
// is unchanged. Decision (architect): one endGame (gameEnd.ts) for the track's end and for system answers.
import { describe, expect, it } from "vitest";
import { apply } from "./index.ts";
import type { Answer, GameEvent, GameState, Ruleset, Side, Step } from "./index.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { applied, marker, openWith, playAnswer, setupPlus, sideCard, startGame, withCards } from "./test/game.ts";

const opsMod: Step = {
  op: "modifier",
  mod: { hook: "opsValue", side: "both", add: -1 },
  duration: { kind: "turnEnd" },
};
const turnEndTrigger: Step = { op: "trigger", hook: "turnEnd", do: [marker("late")], duration: { kind: "turnEnd" } };

/** LIO plays l2 for its event, which leaves a modifier and a trigger in force; SAE's play is open. Frozen. */
function inForce(): { rs: Ruleset; state: GameState } {
  const rs = withCards(sideCard("l2", 2, [opsMod, turnEndTrigger]));
  const opened = openWith(startGame(2, 2, rs, setupPlus({}, 2, 2)), "l1", "s1", rs).state;
  const state = applied(opened, playAnswer(opened, "lio", "l2", "event"), rs).state;
  return { rs, state: deepFreeze(state) };
}

/** The ended events a game over with `state`'s modifiers and triggers in force tells: modifiers first, in order. */
const endedEvents = (state: GameState): GameEvent[] => [
  ...state.public.modifiers.map(({ source, mod }): GameEvent => ({
    kind: "modifierEnded",
    visibility: "public",
    source,
    mod,
  })),
  ...state.public.triggers.map(({ source, hook }): GameEvent => ({
    kind: "triggerEnded",
    visibility: "public",
    source,
    hook,
  })),
];

function ended(rs: Ruleset, state: GameState, answer: Answer) {
  const before = JSON.stringify(state);
  const r = apply(rs, state, answer);
  if (!r.ok) throw new Error(`expected ok, got ${r.error.code}: ${r.error.message}`);
  expect(JSON.stringify(state)).toBe(before);
  return r.value;
}

describe("a game ended by a system answer leaves nothing in force (#910 follow-up)", () => {
  it("the starting position has a modifier and a trigger from l2 in force, and SAE's play open", () => {
    const { state } = inForce();
    expect(state.public.modifiers.map((m) => m.source)).toEqual(["l2"]);
    expect(state.public.triggers.map((t) => t.source)).toEqual(["l2"]);
    expect(state.public.pending.map((d) => d.side)).toEqual(["sae"]);
  });

  it.each(["lio", "sae"] as const)("%s resigns: no modifier or trigger is left, each with its ended event", (side) => {
    const { rs, state } = inForce();
    const { state: next, events } = ended(rs, state, { system: "resign", side });
    const winner: Side = side === "lio" ? "sae" : "lio";
    expect(next.public.status).toEqual({ kind: "over", winner, reason: "resigned" });
    expect(next.public.modifiers).toEqual([]);
    expect(next.public.triggers).toEqual([]);
    expect(events).toEqual(endedEvents(state));
    expect(events.map((e) => e.kind)).toEqual(["modifierEnded", "triggerEnded"]);
  });

  it("SAE times out: no modifier or trigger is left, each with its ended event", () => {
    const { rs, state } = inForce();
    const { state: next, events } = ended(rs, state, { system: "timeout", side: "sae" });
    expect(next.public.status).toEqual({ kind: "over", winner: "lio", reason: "timeout" });
    expect(next.public.modifiers).toEqual([]);
    expect(next.public.triggers).toEqual([]);
    expect(events).toEqual(endedEvents(state));
  });

  it("a draw on time ends them too, with no winner", () => {
    const { rs, state } = inForce();
    const { state: next, events } = ended(rs, state, { system: "timeout", side: "both", covered: "lio" });
    expect(next.public.status).toEqual({ kind: "over", winner: null, reason: "timeout" });
    expect(next.public.modifiers).toEqual([]);
    expect(next.public.triggers).toEqual([]);
    expect(events).toEqual(endedEvents(state));
  });

  it("nothing is open after it: no decision, no program, no pick", () => {
    const { rs, state } = inForce();
    const { state: next } = ended(rs, state, { system: "resign", side: "sae" });
    expect(next.public.pending).toEqual([]);
    expect(next.public.stack).toEqual([]);
    expect(next.private.lio.picks).toEqual([]);
    expect(next.private.sae.picks).toEqual([]);
    expect(next.meta.seq).toBe(state.meta.seq + 1);
  });
});
