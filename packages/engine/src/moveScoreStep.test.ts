// A card's move of the score track (#1106, plan step 3d): moveScore moves it 1 or 2 steps towards one side, through the
// same function as scoring and a crisis, so reaching a side's end wins the game at once, wherever the card's event is.
import { describe, expect, it } from "vitest";
import { createGame, hiddenPart, reconstruct, viewFor } from "./index.ts";
import type { GameEvent, GameState, Ruleset, Setup, Side, Step } from "./index.ts";
import { startProgram } from "./stack.ts";
import { SCORING } from "./test/credibility.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { answerYesNo, applied, choose, forEach, ifYes, marker, markers, openWith, orderAnswer } from "./test/game.ts";
import {
  playAnswer,
  playAnswers,
  ruleset,
  setupPlus,
  sideCard,
  startAtPlay,
  startGame,
  withCards,
} from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";
import { mapGame } from "./test/mapGame.ts";
import { placeAll } from "./test/placing.ts";

const score = (towards: Side, by: 1 | 2 = 1): Step => ({ op: "moveScore", towards, by });
const reaction = (hook: "cardPlayed" | "turnEnd", steps: Step[]): Step => ({
  op: "trigger",
  hook,
  do: steps,
  duration: { kind: "turnEnd" },
});
const after = marker("after");
const moves = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.kind === "scoreChanged" ? [`${e.from} to ${e.to}`] : []));

/** A game of 2 turns, with 1 play a side, at the lead picks, its track at `from`. LIO also holds s9, a rival card. */
const gameFrom = (from: number, rs: Ruleset): GameState => {
  const setup: Setup = {
    ...setupPlus({ lio: ["s9"] }, 2, 1),
    firstEra: "era-1",
    map: { ...testMap(), scoring: SCORING },
  };
  const state = startGame(2, 1, rs, setup);
  return { ...state, public: { ...state.public, score: from } };
};
/** The same game at LIO's first play, with no card running, the track at `from`. */
const playFrom = (from: number): GameState => {
  const state = playAnswers(gameFrom(0, ruleset), 2);
  return { ...state, public: { ...state.public, score: from } };
};
/** Runs `steps` as the event of l2, played by LIO, with the track at `from`, then the marker "after". */
const run = (steps: Step[], from = 0, state: GameState = playFrom(from)) => {
  const r = startProgram(ruleset, deepFreeze(state), [...steps, after], "l2", "lio");
  if (!r.ok) throw new Error(`startProgram rejected: ${r.error.code}`);
  return r.value;
};

/** What an ended game must be: over for `winner` at the track's end, with nothing left to run or answer. */
function expectWon(state: GameState, winner: Side): void {
  expect(state.public.status).toEqual({ kind: "over", winner, reason: "trackEnd" });
  expect(state.public.score).toBe(winner === "lio" ? -10 : 10);
  expect(state.public.pending).toEqual([]);
  expect(state.public.stack).toEqual([]);
  expect(state.public.triggers).toEqual([]);
}

describe("moveScore", () => {
  it("moves the track 1 or 2 steps towards LIO or SAE, tells everyone which card did it, and runs on", () => {
    const { state, events } = run([score("lio", 2)]);
    expect(state.public.score).toBe(-2);
    expect(events).toContainEqual({
      kind: "scoreChanged",
      visibility: "public",
      from: 0,
      to: -2,
      source: "l2",
      by: "lio",
    });
    expect(markers(events)).toEqual(["after"]);
    expect(moves(run([score("sae")], 3).events)).toEqual(["3 to 4"]);
  });

  it("in a game without a score track does nothing, with no event, and the card goes on", () => {
    for (const state of [startAtPlay(), mapGame()]) {
      const done = run([score("lio")], 0, state);
      expect("score" in done.state.public).toBe(false);
      expect([moves(done.events), markers(done.events)]).toEqual([[], ["after"]]);
    }
  });

  it("is invalidProgram without a card or the side that played it, with a track or without", () => {
    for (const state of [playFrom(0), startAtPlay()]) {
      for (const [card, player] of [[], ["l2"], [undefined, "lio"]] as [string?, Side?][]) {
        const r = startProgram(ruleset, state, [score("lio")], card, player);
        expect(r.ok ? "ran" : r.error.code).toBe("invalidProgram");
      }
    }
  });

  it("each side's view and the rest of the state give the whole state back in the middle of its card", () => {
    const { state } = run([score("lio"), choose("a")]);
    expect(state.public.score).toBe(-1);
    for (const side of ["lio", "sae"] as const) {
      expect(viewFor(state, side).public.score).toBe(-1);
      expect(reconstruct(viewFor(state, side), hiddenPart(state, side))).toEqual(state);
    }
  });
});

describe("moveScore at the track's end: the game is won at once and nothing after it happens", () => {
  it("stops at the end, though the step would go past it, for the side it moved towards", () => {
    const won = run([score("lio", 2)], -9);
    expectWon(won.state, "lio");
    expect(moves(won.events)).toEqual(["-9 to -10"]);
    expect(markers(won.events)).toEqual([]);
    expectWon(run([score("sae")], 9).state, "sae");
  });

  it("inside the branch a yes picks", () => {
    const asked = run([choose("a"), ifYes("a", [score("lio"), marker("inside")], [marker("no")])], -9);
    const won = answerYesNo(asked.state, true);
    expectWon(won.state, "lio");
    expect(markers(won.events)).toEqual([]);
    expect(answerYesNo(asked.state, false).state.public.score).toBe(-9);
  });

  it("inside a forEach, before its next round", () => {
    const won = run([forEach(["x", "y", "z"], "v", [score("sae"), marker("round")])], 8);
    expectWon(won.state, "sae");
    expect(moves(won.events)).toEqual(["8 to 9", "9 to 10"]);
    expect(markers(won.events)).toEqual(["round"]);
  });

  it("in the first lead card, before the second one's event", () => {
    const rs = withCards(sideCard("l1", 2, [score("lio"), after]), sideCard("s1", 1, [marker("second")]));
    const won = openWith(gameFrom(-9, rs), "l1", "s1", rs);
    expectWon(won.state, "lio");
    expect(markers(won.events)).toEqual([]);
  });

  it("in a rival card's event before its points, which are never spent", () => {
    const rs = withCards(sideCard("s9", 2, [score("sae"), after]));
    const opened = openWith(gameFrom(9, rs), "l1", "s1", rs).state;
    const asked = applied(opened, playAnswer(opened, "lio", "s9", "points"), rs).state;
    const won = applied(asked, orderAnswer(asked, "lio", "before"), rs);
    expectWon(won.state, "sae");
    expect(won.events.find((e) => e.kind === "scoreChanged")).toMatchObject({ source: "s9", by: "lio" });
    expect(won.events.some((e) => e.kind === "pointsSpent")).toBe(false);
  });

  /** Turn 1 played out, or up to the game's end, with the track at `from` and the reactions `lio` and `sae` set by the
   *  lead cards l1 and s1: its last state and the events of its plays. */
  const turnWith = (lio: Step, sae: Step, from: number) => {
    const rs = withCards(sideCard("l1", 2, [lio]), sideCard("s1", 1, [sae]));
    const opened = openWith(gameFrom(from, rs), "l1", "s1", rs).state;
    const first = applied(opened, playAnswer(opened, "lio", "l2", "event"), rs);
    if (first.state.public.status.kind === "over") return first;
    return placeAll(applied(first.state, playAnswer(first.state, "sae", "s2", "event"), rs), rs);
  };

  it("in a cardPlayed reaction, before the reaction waiting behind it", () => {
    const waiting = reaction("cardPlayed", [marker("waiting")]);
    const won = turnWith(reaction("cardPlayed", [score("lio"), after]), waiting, -9);
    expectWon(won.state, "lio");
    expect(markers(won.events)).toEqual([]);
    expect(won.events.find((e) => e.kind === "scoreChanged")).toMatchObject({ source: "l1", by: "lio" });
  });

  it("in a turnEnd reaction, before the reaction waiting behind it and the end of the turn", () => {
    const waiting = reaction("turnEnd", [marker("waiting")]);
    const won = turnWith(reaction("turnEnd", [score("sae"), after]), waiting, 9);
    expectWon(won.state, "sae");
    expect(markers(won.events)).toEqual([]);
    expect(won.state.public.turn).toBe(1);
  });

  it("a reaction short of the end lets the one behind it run and the turn end", () => {
    const waiting = reaction("turnEnd", [marker("waiting")]);
    const { state, events } = turnWith(reaction("turnEnd", [score("sae"), after]), waiting, 0);
    expect(markers(events)).toEqual(["after", "waiting"]);
    expect([state.public.score, state.public.turn, state.public.status.kind]).toEqual([1, 2, "active"]);
  });
});

describe("the card checks on a move of the score", () => {
  /** What createGame says of a game whose l2 has `steps` as its event: "accepted", or its message. */
  const verdict = (steps: Step[]): string => {
    const r = createGame(withCards(sideCard("l2", 1, steps)), mapSetup(), "seed-1");
    return r.ok ? "accepted" : (r.error.message ?? "no message");
  };

  it("takes 1 and 2 steps, on a map with no score track too", () => {
    expect(verdict([score("lio"), score("sae", 2)])).toBe("accepted");
  });

  it.each<[string, object, string]>([
    ["3 steps", { by: 3 }, "not 1 or 2"],
    ["0 steps", { by: 0 }, "not 1 or 2"],
    ["steps back", { by: -1 }, "not 1 or 2"],
    ["part of a step", { by: 1.5 }, "not 1 or 2"],
    ["both sides", { towards: "both" }, 'not "lio" or "sae"'],
  ])("refuses %s, inside an if too", (_, change, reason) => {
    const odd = { ...score("lio"), ...change } as Step;
    expect(verdict([odd])).toContain(reason);
    expect(verdict([choose("a"), ifYes("a", [odd])])).toContain(reason);
  });
});
