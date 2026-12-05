// #890 (step 6 of #883): the cardPlayed event tells everyone which card a side played and how, its event or its
// points, so a screen can show the card from events alone (Decision 6). A tech race attempt names the card whose
// points made it. Opening picks keep their own event, openingRevealed. Decisions (architect) on #890.
import { describe, expect, it } from "vitest";
import { eventsFor } from "./index.ts";
import type { Answer, AnswerValue, GameEvent, GameState } from "./index.ts";
import { applied, openWith, orderAnswer, playAnswer, ruleset, setupPlus, startGame } from "./test/game.ts";
import { choose, nextDraw, raceGame, raceRules, techRaceAction } from "./test/techRace.ts";

const played = (events: readonly GameEvent[]) => events.filter((e) => e.kind === "cardPlayed");

/** A 2-turn, 1-play game opened with l1 and s1, LIO also holding s9, so LIO's play is open. */
const atLioPlay = (): GameState => openWith(startGame(2, 1, ruleset, setupPlus({ lio: ["s9"] })), "l1", "s1").state;

describe("cardPlayed: which card a side played, and how", () => {
  it.each(["event", "points"] as const)("a side's own card played for its %s", (as) => {
    const s = atLioPlay();
    const { events } = applied(s, playAnswer(s, "lio", "l2", as));
    expect(played(events)).toEqual([{ kind: "cardPlayed", visibility: "public", side: "lio", card: "l2", as }]);
  });

  it("is the first event of the play, before anything the card does", () => {
    const s = atLioPlay();
    const { events } = applied(s, playAnswer(s, "lio", "l2", "points"));
    expect(events[0]).toMatchObject({ kind: "cardPlayed", card: "l2" });
  });

  it("a neutral card played for its event", () => {
    const s = atLioPlay();
    const { events } = applied(s, playAnswer(s, "lio", "n1", "event"));
    expect(played(events)).toEqual([
      { kind: "cardPlayed", visibility: "public", side: "lio", card: "n1", as: "event" },
    ]);
  });

  it("the rival's card: played for its points, told once when it is played, not again when its order is chosen", () => {
    const s = atLioPlay();
    const first = applied(s, playAnswer(s, "lio", "s9", "points"));
    expect(played(first.events)).toEqual([
      { kind: "cardPlayed", visibility: "public", side: "lio", card: "s9", as: "points" },
    ]);
    const second = applied(first.state, orderAnswer(first.state, "lio", "before"));
    expect(played(second.events)).toEqual([]);
  });

  it("is public: both sides and a spectator see the same event", () => {
    const s = atLioPlay();
    const { events } = applied(s, playAnswer(s, "lio", "l2", "event"));
    const expected = played(events);
    for (const viewer of ["lio", "sae", "spectator"] as const)
      expect(played(eventsFor(events, viewer))).toEqual(expected);
  });

  it("opening picks are not plays: they keep openingRevealed", () => {
    const { events } = openWith(startGame(2, 1, ruleset), "l1", "s1");
    expect(played(events)).toEqual([]);
    expect(events.filter((e) => e.kind === "openingRevealed")).toHaveLength(1);
  });
});

describe("a tech race attempt names the card whose points made it", () => {
  it("techRaceAttempted carries the card in play", () => {
    const start = nextDraw(raceGame(), "lio", 5);
    const asked = applied(start, playAnswer(start, "lio", "l2", "points"), raceRules);
    expect(played(asked.events)).toEqual([
      { kind: "cardPlayed", visibility: "public", side: "lio", card: "l2", as: "points" },
    ]);
    const { events } = applied(asked.state, choose(asked.state, techRaceAction), raceRules);
    expect(events.filter((e) => e.kind === "techRaceAttempted")).toMatchObject([{ side: "lio", card: "l2" }]);
  });
});

describe("Hypersonics' extra play is a play too", () => {
  it("tells cardPlayed for the extra card", () => {
    const begin = raceGame({ marker: -3 });
    const lio = applied(begin, playAnswer(begin, "lio", "l3", "event"), raceRules).state;
    const state = applied(lio, playAnswer(lio, "sae", "s2", "event"), raceRules).state;
    const d = state.public.pending[0]!;
    const value: AnswerValue = { kind: "playCardAs", card: "l4", as: "event" };
    const extra: Answer = { decisionId: d.id, side: d.side, value };
    const { events } = applied(state, extra, raceRules);
    expect(played(events)).toEqual([
      { kind: "cardPlayed", visibility: "public", side: "lio", card: "l4", as: "event" },
    ]);
  });
});
