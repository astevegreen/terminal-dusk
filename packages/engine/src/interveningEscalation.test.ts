// #910: an intervention in a battleground raises Escalation by 1, whatever its result (docs/design/map-and-points.md,
// "Points and actions" 2 and "Escalation": Rises, Crisis at 6, Who caused it; owner, 4 Dec 2026: "Yes, as
// designed"). An intervention anywhere else leaves it alone. Built on the test map (test/map.ts): era era-1's
// battlegrounds are charlie (stability 3; LIO 1, SAE 1) and delta; echo (stability 1; SAE 3) and alpha (stability 2;
// LIO 2) are not battlegrounds. A map game starts with Escalation 2.
import { describe, expect, it } from "vitest";
import { intervene } from "./intervening.ts";
import { legalAnswers } from "./index.ts";
import type { AnswerValue, CountryId, GameEvent, GameState, Side } from "./index.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import {
  accepted,
  applied,
  playAnswer,
  playAnswers,
  ruleset,
  sideCard,
  startGame,
  startWith,
  withCards,
} from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";
import { choose, interveneIn, mapGame, nextDraw, spend } from "./test/mapGame.ts";

const escalationEvents = (events: readonly GameEvent[]) =>
  events.filter((e) => e.kind === "escalationChanged" || e.kind === "escalationCrisis");

/** `side` spends `points` and intervenes in `country`, its next draw being `draw`. */
function interveneWith(start: GameState, side: Side, points: number, country: CountryId, draw: number) {
  const asked = startWith([spend(side, points)], ruleset, nextDraw(start, side, draw)).state;
  return applied(asked, choose(asked, interveneIn(country)));
}

const placeAction: AnswerValue = { kind: "chooseAction", action: "place" };

/** A deep copy of plain JSON, such as a game state: apply's working copy. */
const copyOf = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe("an intervention in a battleground raises Escalation by 1 (#910)", () => {
  it("an intervention in a battleground with a result above 0 raises Escalation from 2 to 3", () => {
    // Charlie: draw 6 + 3 points - 6 = 3.
    const { state, events } = interveneWith(mapGame(), "lio", 3, "charlie", 6);
    expect(events.find((e) => e.kind === "intervened")).toMatchObject({ country: "charlie", result: 3 });
    expect(state.public.escalation).toBe(3);
    expect(escalationEvents(events)).toEqual([{ kind: "escalationChanged", visibility: "public", from: 2, to: 3 }]);
  });

  it("an intervention in a battleground with a result of 0 or below still raises Escalation", () => {
    // Charlie: draw 1 + 1 point - 6 = -4: no influence changes, but Escalation rises.
    const start = mapGame();
    const { state, events } = interveneWith(start, "lio", 1, "charlie", 1);
    expect(events.find((e) => e.kind === "intervened")).toMatchObject({ result: -4, removed: 0, added: 0 });
    expect(state.public.influence).toEqual(start.public.influence);
    expect(state.public.escalation).toBe(3);
    expect(escalationEvents(events)).toEqual([{ kind: "escalationChanged", visibility: "public", from: 2, to: 3 }]);
  });

  it("the rise comes after the intervention's own event, so the log reads in order", () => {
    const { events } = interveneWith(mapGame(), "sae", 2, "charlie", 4);
    const kinds = events.map((e) => e.kind);
    expect(kinds.indexOf("intervened")).toBeLessThan(kinds.indexOf("escalationChanged"));
  });

  it("an intervention in a country that is not a battleground leaves Escalation as it is", () => {
    const lio = interveneWith(mapGame(), "lio", 2, "echo", 4);
    expect(lio.state.public.escalation).toBe(2);
    expect(escalationEvents(lio.events)).toEqual([]);
    // Alpha, by SAE, with a result of 0.
    const sae = interveneWith(mapGame(), "sae", 1, "alpha", 3);
    expect(sae.state.public.escalation).toBe(2);
    expect(escalationEvents(sae.events)).toEqual([]);
  });

  it("a raise from 5 to 6 is a crisis caused by the intervening side, and Escalation drops to 3", () => {
    // At 5 every region of the test map is closed, so this calls intervene directly, as apply does once the
    // target is checked. SAE intervenes in charlie and draws its crisis card from its own deck.
    const state = copyOf(nextDraw(mapGame(), "sae", 4));
    state.public.escalation = 5;
    const events: GameEvent[] = [];
    intervene(state, "sae", "charlie", 2, events);
    expect(escalationEvents(events)).toEqual([
      { kind: "escalationChanged", visibility: "public", from: 5, to: 6 },
      { kind: "escalationCrisis", visibility: "public", side: "sae", value: expect.any(Number) },
      { kind: "escalationChanged", visibility: "public", from: 6, to: 3 },
    ]);
    // Two draws from SAE's deck: the intervention's, then the crisis's. LIO's deck is untouched.
    expect(
      events.filter((e) => e.kind === "contingencyDrawn").map((e) => e.kind === "contingencyDrawn" && e.deck),
    ).toEqual(["sae", "sae"]);
    expect(state.public.escalation).toBe(3);
  });

  it("an intervention's crisis that reaches the track's end wins the game for the rival at once", () => {
    // The test map with a score track, at SAE's last point before LIO's end: SAE's crisis draw takes it there.
    const scoring = {
      track: { end: 10, start: 0 },
      regions: testMap().regions.map((r) => ({ region: r.id, present: 1, ahead: 2, all: 3 })),
    };
    const start = playAnswers(startGame(2, 1, ruleset, mapSetup({ ...testMap(), scoring })), 2);
    const state = copyOf(nextDraw(start, "sae", 4));
    state.public.escalation = 5;
    state.public.score = -9;
    const events: GameEvent[] = [];
    intervene(state, "sae", "charlie", 2, events);
    expect(events.find((e) => e.kind === "escalationCrisis")).toMatchObject({ side: "sae" });
    expect(state.public.score).toBe(-10);
    expect(state.public.status).toEqual({ kind: "over", winner: "lio", reason: "trackEnd", crisis: "sae" });
    expect(state.public.escalation).toBe(6);
    expect(state.public.pending).toEqual([]);
  });

  it("never changes the state it is given (frozen input)", () => {
    const asked = deepFreeze(startWith([spend("lio", 1)], ruleset, nextDraw(mapGame(), "lio", 1)).state);
    const next = accepted(asked, choose(asked, interveneIn("charlie")));
    expect(asked.public.escalation).toBe(2);
    expect(next.public.escalation).toBe(3);
  });
});

describe("the turn-end fall still applies after an intervention's rise (#910)", () => {
  it("a card's intervention in a battleground raises Escalation to 3, and the turn's end brings it back to 2", () => {
    const rs = withCards(sideCard("l3", 2));
    const atPlay = nextDraw(playAnswers(startGame(2, 1, rs, mapSetup()), 2, rs), "lio", 4);
    const asked = applied(atPlay, playAnswer(atPlay, "lio", "l3", "points"), rs).state;
    const done = applied(asked, choose(asked, interveneIn("charlie")), rs);
    expect(done.state.public.escalation).toBe(3);
    // Play on until turn 2, placing rather than intervening, so nothing else touches Escalation.
    let s = done.state;
    let last: GameEvent[] = [];
    while (s.public.turn === 1) {
      const d = s.public.pending[0]!;
      const value = d.kind === "chooseAction" ? placeAction : legalAnswers(rs, s, d.side)[0]!;
      const step = applied(s, { decisionId: d.id, side: d.side, value }, rs);
      s = step.state;
      last = step.events;
    }
    expect(last).toContainEqual({ kind: "escalationChanged", visibility: "public", from: 3, to: 2 });
    expect(s.public.escalation).toBe(2);
  });
});
