// A card's fixed change of influence (#1106, plan step 3c): addInfluence and removeInfluence change one side's
// influence in one named country, with no choice and no points. On the test map (test/map.ts) LIO has 2 in alpha and
// 1 in charlie, SAE 3 in echo and 1 in charlie.
import { describe, expect, it } from "vitest";
import { controller, createGame, hiddenPart, reconstruct, viewFor } from "./index.ts";
import type { GameEvent, GameState, Side, Step } from "./index.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { answerYesNo, choose, ifYes, marker, markers, playAnswers, ruleset } from "./test/game.ts";
import { applied, openWith, playAnswer, sideCard, startAtPlay, startGame, withCards } from "./test/game.ts";
import { startProgram } from "./stack.ts";
import { credMap } from "./test/credibility.ts";
import { mapSetup } from "./test/map.ts";
import { countOf, mapGame } from "./test/mapGame.ts";

const add = (side: Side, country: string, amount: number): Step => ({ op: "addInfluence", side, country, amount });
const remove = (side: Side, country: string, amount: number): Step => ({
  op: "removeInfluence",
  side,
  country,
  amount,
});
/** Runs `steps` as the event of l2, played by LIO, then a marker "after" that tells whether the program ran on. */
const run = (steps: Step[], state: GameState = mapGame()) => {
  const r = startProgram(ruleset, deepFreeze(state), [...steps, marker("after")], "l2", "lio");
  if (!r.ok) throw new Error(`startProgram rejected: ${r.error.code}`);
  return r.value;
};
const changes = (events: readonly GameEvent[]): string[] =>
  events.flatMap((e) => (e.kind === "influenceChanged" ? [`${e.side} ${e.country} ${e.change}`] : []));

describe("addInfluence and removeInfluence", () => {
  it("adds the amount to the side's own influence there, tells everyone, asks nobody and runs on", () => {
    const { state, events } = run([add("sae", "charlie", 2)]);
    expect(countOf(state, "charlie", "sae")).toBe(3);
    expect(countOf(state, "charlie", "lio")).toBe(1);
    expect(events).toContainEqual({
      kind: "influenceChanged",
      visibility: "public",
      side: "sae",
      country: "charlie",
      change: 2,
      source: "l2",
      by: "lio",
    });
    expect(state.public.pending.filter((d) => d.kind === "placeInfluence")).toEqual([]);
    expect(markers(events)).toEqual(["after"]);
  });

  it("removes the amount, stops at 0, and says how much really came off", () => {
    const some = run([remove("sae", "echo", 2)]);
    expect(countOf(some.state, "echo", "sae")).toBe(1);
    expect(changes(some.events)).toEqual(["sae echo -2"]);
    const all = run([remove("sae", "echo", 5)]);
    expect(countOf(all.state, "echo", "sae")).toBe(0);
    expect(changes(all.events)).toEqual(["sae echo -3"]);
  });

  it("removing where the side has none changes nothing, has no event and runs on", () => {
    const start = mapGame();
    const { state, events } = run([remove("lio", "echo", 1)], start);
    expect(state.public.influence).toEqual(start.public.influence);
    expect(changes(events)).toEqual([]);
    expect(markers(events)).toEqual(["after"]);
  });

  it("needs no reach, and works in a region Escalation has closed", () => {
    // Foxtrot has no neighbours, so LIO can never place there; at Escalation 5 every region is closed.
    const start = mapGame();
    const closed = { ...start, public: { ...start.public, escalation: 5 } };
    const { state, events } = run([add("lio", "foxtrot", 1), remove("lio", "alpha", 1)], closed);
    expect(changes(events)).toEqual(["lio foxtrot 1", "lio alpha -1"]);
    expect(controller(state.public, "foxtrot")).toBe("lio");
  });

  it("does nothing, with no event, in a country the map lacks or a game without a map, and the card goes on", () => {
    const start = mapGame();
    const unknown = run([add("lio", "nowhere", 1), remove("sae", "nowhere", 1)], start);
    expect(unknown.state.public.influence).toEqual(start.public.influence);
    expect([changes(unknown.events), markers(unknown.events)]).toEqual([[], ["after"]]);
    const noMap = run([add("lio", "alpha", 1), remove("sae", "alpha", 1)], startAtPlay());
    expect("influence" in noMap.state.public).toBe(false);
    expect([changes(noMap.events), markers(noMap.events)]).toEqual([[], ["after"]]);
  });

  it("is no intervention or placement: Credibility's counts stay as they were", () => {
    const start = playAnswers(startGame(2, 1, ruleset, mapSetup(credMap())), 2);
    const { state, events } = run([remove("sae", "charlie", 1), add("lio", "charlie", 1)], start);
    expect(changes(events)).toEqual(["sae charlie -1", "lio charlie 1"]);
    expect(start.public.credibility).toEqual({ lio: 0, sae: 0 });
    expect(state.public.credibility).toEqual(start.public.credibility);
    expect(state.public.credibilityTurn).toEqual(start.public.credibilityTurn);
  });

  it("is invalidProgram without a card or the side that played it, with a map or without", () => {
    for (const state of [mapGame(), startAtPlay()]) {
      for (const [card, player] of [[], ["l2"], [undefined, "lio"]] as [string?, Side?][]) {
        const r = startProgram(ruleset, state, [add("lio", "alpha", 1)], card, player);
        expect(r.ok ? "ran" : r.error.code).toBe("invalidProgram");
      }
    }
  });

  it("runs in the branch a yes picks, and only there", () => {
    const steps = [choose("a"), ifYes("a", [add("lio", "delta", 1)], [remove("sae", "echo", 1)])];
    expect(changes(answerYesNo(run(steps).state, true).events)).toEqual(["lio delta 1"]);
    expect(changes(answerYesNo(run(steps).state, false).events)).toEqual(["sae echo -1"]);
  });

  it.each(["cardPlayed", "turnEnd"] as const)(
    "runs in a %s reaction, for the card that set it and its player",
    (hook) => {
      const set: Step = { op: "trigger", hook, do: [add("lio", "delta", 1)], duration: { kind: "turnEnd" } };
      const rs = withCards(sideCard("l1", 2, [set]));
      const opened = openWith(startGame(2, 1, rs, mapSetup()), "l1", "s1", rs).state;
      const lio = applied(opened, playAnswer(opened, "lio", "l2", "event"), rs);
      const sae = applied(lio.state, playAnswer(lio.state, "sae", "s2", "event"), rs);
      const made = [lio, sae].map(({ events }) => events.filter((e) => e.kind === "influenceChanged"));
      const change = { side: "lio", country: "delta", change: 1, source: "l1", by: "lio" };
      const once = [expect.objectContaining(change)];
      expect(made).toEqual(hook === "cardPlayed" ? [once, once] : [[], once]);
    },
  );

  it("each side's view and the rest of the state give the whole state back in the middle of its card", () => {
    const { state } = run([add("lio", "delta", 2), choose("a"), marker("end")]);
    expect(countOf(state, "delta", "lio")).toBe(2);
    for (const side of ["lio", "sae"] as const) {
      expect(viewFor(state, side).public.influence).toEqual(state.public.influence);
      expect(reconstruct(viewFor(state, side), hiddenPart(state, side))).toEqual(state);
    }
  });
});

describe("the card checks on a fixed change of influence", () => {
  /** What createGame says of a game whose l2 has `steps` as its event: "accepted", or its message. */
  const verdict = (steps: Step[]): string => {
    const r = createGame(withCards(sideCard("l2", 1, steps)), mapSetup(), "seed-1");
    return r.ok ? "accepted" : (r.error.message ?? "no message");
  };

  it("takes a well-formed step, a country the map lacks included", () => {
    expect(verdict([add("lio", "alpha", 1), remove("sae", "nowhere", 3)])).toBe("accepted");
  });

  it.each<[string, object, string]>([
    ["an amount of 0", { amount: 0 }, "not a whole number, 1 or more"],
    ["a negative amount", { amount: -1 }, "not a whole number, 1 or more"],
    ["a part of an influence", { amount: 1.5 }, "not a whole number, 1 or more"],
    ["both sides", { side: "both" }, 'not "lio" or "sae"'],
    ["no country", { country: "" }, "no named country"],
  ])("refuses %s, inside an if too", (_, change, reason) => {
    for (const step of [add("lio", "alpha", 1), remove("lio", "alpha", 1)]) {
      const odd = { ...step, ...change } as Step;
      expect(verdict([odd])).toContain(reason);
      expect(verdict([choose("a"), ifYes("a", [odd])])).toContain(reason);
    }
  });
});
