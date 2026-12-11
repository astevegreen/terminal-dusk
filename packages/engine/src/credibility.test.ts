// #1068: Credibility (docs/design/map-and-points.md, "Escalation": Credibility; owner, 22 Oct and 11 Dec 2026). Each
// turn each side must spend a minimum of points on interventions; the minimum comes from the Escalation band, counted
// at the end of the turn; only interventions count; a side that falls short has a credibility gap and the shared
// track moves towards the rival. Every number is scenario data (map.credibility); the numbers here are made up for the
// tests. Built on the test map (test/map.ts): echo (stability 1, SAE 3) is not a battleground, charlie (stability 3,
// LIO 1, SAE 1) is. A map game starts with Escalation 2.
import { describe, expect, it } from "vitest";
import { credibilityRequired } from "./credibility.ts";
import { createGame } from "./index.ts";
import type { GameEvent, GameState, MapCredibility, MapScoring, Ruleset, SetupMap, Side } from "./index.ts";
import { applied, playAnswer, playAnswers, sideCard, startGame, withCards } from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";
import { choose, interveneIn, nextDraw, spend } from "./test/mapGame.ts";
import { placeAction, TECH_RACE, techRaceAction } from "./test/techRace.ts";

const SCORING: MapScoring = {
  track: { end: 10, start: 0 },
  regions: testMap().regions.map((r) => ({ region: r.id, present: 1, ahead: 2, all: 3 })),
};
/** Made-up numbers: 3 below Escalation 3, 1 from 3, 0 from 5; a gap moves the track 2. */
const CRED: MapCredibility = {
  bands: [
    { from: 0, required: 3 },
    { from: 3, required: 1 },
    { from: 5, required: 0 },
  ],
  gap: 2,
};
const rules: Ruleset = withCards(sideCard("l2", 3), sideCard("s2", 3), sideCard("l3", 3), sideCard("s3", 3));

const credMap = (extra: Partial<SetupMap> = {}): SetupMap => ({
  ...testMap(),
  scoring: SCORING,
  credibility: CRED,
  ...extra,
});

/** A game with Credibility on at LIO's first play (opening picks made), with `public` changed by `patch`. */
function credGame(map: SetupMap = credMap(), patch: Partial<GameState["public"]> = {}): GameState {
  const state = playAnswers(startGame(2, 1, rules, mapSetup(map, 2, 1)), 2, rules);
  return { ...state, public: { ...state.public, ...patch } };
}

/** `side` plays `card` for its points and intervenes in `country`, its next draw being `draw`. */
function intervenes(state: GameState, side: Side, card: string, country: string, draw = 6) {
  const asked = applied(nextDraw(state, side, draw), playAnswer(state, side, card, "points"), rules).state;
  return applied(asked, choose(asked, interveneIn(country)), rules);
}

/** `side` plays `card` for its event (none). */
const eventPlay = (state: GameState, side: Side, card: string) =>
  applied(state, playAnswer(state, side, card, "event"), rules);

const gaps = (events: readonly GameEvent[]) => events.filter((e) => e.kind === "credibilityGap");

describe("Credibility in public state", () => {
  it("starts each side at 0 points spent on interventions, present only when the map has Credibility", () => {
    expect(credGame().public.credibility).toEqual({ lio: 0, sae: 0 });
    expect(credGame({ ...testMap(), scoring: SCORING }).public.credibility).toBeUndefined();
  });
});

describe("the requirement, looked up by Escalation band from the data", () => {
  it("takes the band with the highest start at or below the level", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((level) => credibilityRequired(CRED, level))).toEqual([3, 3, 3, 1, 1, 0, 0]);
  });
});

describe("only interventions count", () => {
  it("an intervention adds the points spent on it to its side's count", () => {
    const { state } = intervenes(credGame(), "lio", "l2", "echo");
    expect(state.public.credibility).toEqual({ lio: 3, sae: 0 });
  });

  it("an intervention paid for by a card event's points counts too: it is an intervention", () => {
    const eventRules = withCards(sideCard("l2", 1, [spend("lio", 2)]), sideCard("s2", 3));
    const start = playAnswers(startGame(2, 1, eventRules, mapSetup(credMap(), 2, 1)), 2, eventRules);
    const asked = applied(nextDraw(start, "lio", 6), playAnswer(start, "lio", "l2", "event"), eventRules).state;
    const { state } = applied(asked, choose(asked, interveneIn("echo")), eventRules);
    expect(state.public.credibility).toEqual({ lio: 2, sae: 0 });
  });

  it("an event play adds nothing", () => {
    const { state } = eventPlay(credGame(), "lio", "l2");
    expect(state.public.credibility).toEqual({ lio: 0, sae: 0 });
  });

  it("placing influence adds nothing", () => {
    const start = credGame();
    const asked = applied(start, playAnswer(start, "lio", "l2", "points"), rules).state;
    const placed = applied(asked, choose(asked, placeAction), rules).state;
    expect(placed.public.credibility).toEqual({ lio: 0, sae: 0 });
  });

  it("a tech race attempt adds nothing", () => {
    const start = credGame(credMap({ techRace: TECH_RACE }));
    const asked = applied(nextDraw(start, "lio", 4), playAnswer(start, "lio", "l2", "points"), rules).state;
    const { state, events } = applied(asked, choose(asked, techRaceAction), rules);
    expect(events.some((e) => e.kind === "techRaceAttempted")).toBe(true);
    expect(state.public.credibility).toEqual({ lio: 0, sae: 0 });
  });
});

describe("the end-of-turn count", () => {
  it("a side short of its requirement has a credibility gap and the track moves the data's amount to the rival", () => {
    const lio = intervenes(credGame(), "lio", "l2", "echo").state;
    const { state, events } = eventPlay(lio, "sae", "s2");
    expect(gaps(events)).toEqual([
      { kind: "credibilityGap", visibility: "public", side: "sae", spent: 0, required: 3 },
    ]);
    // Towards LIO is towards -end.
    expect(state.public.score).toBe(-2);
  });

  it("a side that met its requirement has no gap", () => {
    const lio = intervenes(credGame(), "lio", "l2", "echo").state;
    const { events } = eventPlay(lio, "sae", "s2");
    expect(gaps(events).map((e) => e.side)).toEqual(["sae"]);
  });

  it("uses Escalation as the turn ends, before it falls by 1", () => {
    // LIO intervenes in charlie, a battleground: Escalation rises from 2 to 3, where 1 is required.
    const lio = intervenes(credGame(), "lio", "l2", "charlie").state;
    expect(lio.public.escalation).toBe(3);
    const { state, events } = eventPlay(lio, "sae", "s2");
    expect(gaps(events)).toEqual([
      { kind: "credibilityGap", visibility: "public", side: "sae", spent: 0, required: 1 },
    ]);
    const kinds = events.map((e) => e.kind).filter((k) => k === "credibilityGap" || k === "escalationChanged");
    expect(kinds).toEqual(["credibilityGap", "escalationChanged"]);
    expect(state.public.escalation).toBe(2);
  });

  it("with both sides short, both gaps are shown and the track moves by the difference: not at all", () => {
    const lio = eventPlay(credGame(), "lio", "l2").state;
    const { state, events } = eventPlay(lio, "sae", "s2");
    expect(gaps(events).map((e) => e.side)).toEqual(["lio", "sae"]);
    expect(events.some((e) => e.kind === "scoreChanged")).toBe(false);
    expect(state.public.score).toBe(0);
  });

  it("a band requiring 0 never makes a gap", () => {
    const lio = eventPlay(credGame(credMap(), { escalation: 5 }), "lio", "l2").state;
    expect(gaps(eventPlay(lio, "sae", "s2").events)).toEqual([]);
  });

  it("starts the next turn's count at 0", () => {
    const lio = intervenes(credGame(), "lio", "l2", "echo").state;
    const { state } = eventPlay(lio, "sae", "s2");
    expect(state.public.turn).toBe(2);
    expect(state.public.credibility).toEqual({ lio: 0, sae: 0 });
  });

  it("a gap that reaches the rival's end of the track wins the game for the rival at once", () => {
    const lio = intervenes(credGame(credMap(), { score: -9 }), "lio", "l2", "echo").state;
    const { state } = eventPlay(lio, "sae", "s2");
    expect(state.public.score).toBe(-10);
    expect(state.public.status).toEqual({ kind: "over", winner: "lio", reason: "trackEnd" });
  });

  it("does nothing when the map has no Credibility", () => {
    const off = credGame({ ...testMap(), scoring: SCORING });
    const { state, events } = eventPlay(eventPlay(off, "lio", "l2").state, "sae", "s2");
    expect(gaps(events)).toEqual([]);
    expect(state.public.score).toBe(0);
  });
});

describe("createGame checks the Credibility data", () => {
  const refuses = (credibility: unknown, extra: Partial<SetupMap> = {}) => {
    const map = { ...credMap(extra), credibility } as SetupMap;
    const r = createGame(rules, mapSetup(map, 2, 1), "seed-1");
    return !r.ok && r.error.code === "invalidSetup";
  };

  it("accepts the made-up table", () => {
    expect(refuses(CRED)).toBe(false);
  });

  it.each([
    ["no bands", { bands: [], gap: 2 }],
    ["a first band not starting at 0", { bands: [{ from: 1, required: 3 }], gap: 2 }],
    [
      "bands out of order",
      {
        bands: [
          { from: 0, required: 3 },
          { from: 3, required: 1 },
          { from: 3, required: 0 },
        ],
        gap: 2,
      },
    ],
    [
      "a band past Escalation's top",
      {
        bands: [
          { from: 0, required: 3 },
          { from: 7, required: 0 },
        ],
        gap: 2,
      },
    ],
    [
      "a requirement that rises with Escalation",
      {
        bands: [
          { from: 0, required: 1 },
          { from: 3, required: 2 },
        ],
        gap: 2,
      },
    ],
    ["a negative requirement", { bands: [{ from: 0, required: -1 }], gap: 2 }],
    ["a gap that moves nothing", { bands: [{ from: 0, required: 3 }], gap: 0 }],
    ["a fractional gap", { bands: [{ from: 0, required: 3 }], gap: 1.5 }],
    ["not an object", 3],
  ])("refuses %s", (_, credibility) => {
    expect(refuses(credibility)).toBe(true);
  });

  it("refuses Credibility on a map without a score track", () => {
    const map: SetupMap = { ...testMap(), credibility: CRED };
    const r = createGame(rules, mapSetup(map, 2, 1), "seed-1");
    expect(r.ok).toBe(false);
  });
});
