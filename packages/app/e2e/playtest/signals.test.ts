// What a tester's run shows without their words (signals.ts, roundSignals.ts) and the debrief's perception check
// (perception.ts), from logged truth shaped as page.ts reads it.
import { describe, expect, it } from "vitest";
import { comparePerception, eraWords, firstNumber, whoWasAhead } from "./perception.ts";
import { roundAgreement, roundArc } from "./roundSignals.ts";
import type { RunSignals } from "./roundSignals.ts";
import { computeSignals, humanWon, stateKey } from "./signals.ts";
import type { Action, Truth } from "./signals.ts";

const game = (over: Partial<Truth> = {}): Truth => ({
  inGame: true,
  screen: "game",
  uiHash: "a",
  side: "lio",
  seq: 1,
  turn: 1,
  era: "era-1",
  score: 7,
  escalation: 2,
  status: "active",
  winner: null,
  reason: null,
  handCount: 0,
  decisionKind: "bidContingency",
  decisionId: "d0",
  lastLog: null,
  ...over,
});

const run: Action[] = [
  { step: 1, tool: "look", truth: { inGame: false, screen: "home", uiHash: "h" } },
  { step: 2, tool: "click", args: {}, truth: { inGame: false, screen: "side picker", uiHash: "p" } },
  { step: 3, tool: "click", args: {}, truth: game() },
  { step: 3, tool: "note", text: "hm" },
  { step: 4, tool: "click", args: {}, truth: game() },
  { step: 5, tool: "press", args: { keys: ["Enter"] }, truth: game() },
  { step: 6, tool: "look", truth: game() },
  { step: 7, tool: "click", args: {}, truth: game() },
  {
    step: 8,
    tool: "click",
    args: {},
    truth: game({ seq: 9, decisionId: "d9", decisionKind: "playCardAs", handCount: 7 }),
  },
  { step: 9, tool: "click", args: {}, truth: game({ seq: 14, decisionId: "d14", score: 5, escalation: 5 }) },
  { step: 10, tool: "click", args: {}, truth: game({ seq: 20, decisionId: "d20", turn: 2, escalation: 3, score: 5 }) },
  {
    step: 11,
    tool: "click",
    args: {},
    truth: game({ seq: 40, turn: 3, decisionId: null, status: "over", winner: "sae", reason: "turnsEnd", score: 2 }),
  },
  { step: 11, tool: "quit", reason: "game over", truth: game({ status: "over" }) },
];

describe("signals of one run", () => {
  it("logs when a purchase tester reached the checkout and got the game, with no game played (#1238)", () => {
    const shop: Action[] = [
      { step: 1, tool: "look", truth: { inGame: false, screen: "home", uiHash: "h" } },
      { step: 2, tool: "click", truth: { inGame: false, screen: "dialog: Checkout", uiHash: "c" } },
      { step: 3, tool: "click", truth: { inGame: false, screen: "home", uiHash: "b", bought: "paid" } },
    ];
    expect(computeSignals(shop).arc).toMatchObject({ checkout: 2, bought: 3 });
    const { arc } = computeSignals(run);
    expect([arc["checkout"], arc["bought"]]).toEqual([undefined, undefined]);
  });

  it("logs when a tester reached the online lobby and an online game, apart from a game against the AI (#1238)", () => {
    const online: Action[] = [
      { step: 1, tool: "click", truth: { inGame: false, screen: "lobby", uiHash: "l" } },
      { step: 2, tool: "click", truth: game({ online: false }) },
      { step: 3, tool: "click", truth: game({ online: true }) },
    ];
    expect(computeSignals(online).arc).toMatchObject({ lobby: 1, inGame: 2, onlineGame: 3 });
    const { arc } = computeSignals(run);
    expect([arc["lobby"], arc["onlineGame"]]).toEqual([undefined, undefined]);
  });

  it("reads the arc of a whole game, its last state and whether the human won", () => {
    const { arc } = computeSignals(run, { ended: "quit" });
    expect(arc).toMatchObject({
      inGame: 3,
      firstAnswer: 8,
      firstScoring: 9,
      firstCrisis: 10,
      firstTurnEnd: 10,
      gameOver: 11,
      furthestTurn: 3,
      finalEra: "era-1",
      finalScore: 2,
      winner: "sae",
      reason: "turnsEnd",
      side: "lio",
      humanWon: false,
      ended: "game over",
    });
    expect(arc["eraChange"]).toBeUndefined();
    const eraRun = [
      { step: 1, tool: "click", truth: game() },
      { step: 2, tool: "click", truth: game({ era: "era-2" }) },
    ];
    expect(computeSignals(eraRun).arc["eraChange"]).toBe(2);
    expect(computeSignals(run.slice(0, 4), { ended: "stalled" }).arc["ended"]).toBe("stalled");
  });

  it("counts inputs that changed nothing, and a run of three as a stall; a look neither breaks nor extends it", () => {
    const s = computeSignals(run);
    expect(s.inputs).toBe(9);
    expect(s.noEffectInputs).toBe(3);
    expect(s.stalls).toEqual([
      { from: 4, to: 7, length: 3, screen: "game", inputs: ["click on game", "press Enter on game"] },
    ]);
    expect(s.noEffect[0]).toEqual({ input: "click on game", count: 2 });
    expect(s.screens).toMatchObject({ home: 1, "side picker": 1, game: 9 });
  });

  it("treats a new step, a new decision or changed screen text as an effect", () => {
    expect(stateKey(game({ seq: 2 }))).not.toBe(stateKey(game()));
    expect(stateKey(game({ decisionId: "d1" }))).not.toBe(stateKey(game()));
    expect(stateKey(game({ uiHash: "b" }))).not.toBe(stateKey(game()));
    expect(stateKey(game({ screen: "dialog: Partnership" }))).not.toBe(stateKey(game()));
    expect(stateKey(game({ handCount: 3, lastLog: "x" }))).toBe(stateKey(game()));
    expect(stateKey({ error: "gone" })).toBeNull();
  });

  it("sees a crisis by Escalation at 6, the log's crisis line, or a drop of two or more to 3", () => {
    const at = (prev: Partial<Truth>, now: Partial<Truth>) =>
      computeSignals([
        { step: 1, tool: "click", truth: game(prev) },
        { step: 2, tool: "click", truth: game(now) },
      ]).arc["firstCrisis"];
    expect(at({ escalation: 5 }, { escalation: 6 })).toBe(2);
    expect(
      at({ escalation: 3 }, { escalation: 3, lastLog: "Crisis: SAE draws 2. The lines that follow show the result." }),
    ).toBe(2);
    expect(at({ escalation: 5 }, { escalation: 3 })).toBe(2);
    expect(at({ escalation: 4 }, { escalation: 3 })).toBeUndefined();
  });

  it("tells whether the human won only once the game is over with a winner", () => {
    expect(humanWon(game({ status: "over", winner: "lio" }))).toBe(true);
    expect(humanWon(game({ status: "over", winner: null }))).toBeNull();
    expect(humanWon(game())).toBeNull();
  });
});

describe("perception check", () => {
  it("compares turn, era, who was ahead, the lead and Escalation with the logged state", () => {
    const truth = game({ turn: 2, era: "era-1", score: 4, escalation: 3 });
    const p = comparePerception(
      {
        turn: "turn 2 of 3",
        era: "The Thaw",
        who_was_ahead: "the AI",
        score: "-4",
        escalation: 5,
        trying_to: "win Europe",
      },
      truth,
    );
    expect(p).toMatchObject({ answered: 5, correct: 4, goal: "win Europe" });
    expect(p?.fields["escalation"]).toEqual({ said: 5, actual: 3, match: false });
    expect(p?.fields["who_was_ahead"]).toEqual({ said: "the AI", actual: "them", match: true });
    expect(comparePerception({ era: "Era 2", who_was_ahead: "me" }, truth)?.correct).toBe(0);
    expect(comparePerception({ turn: null, era: "not sure" }, truth)?.answered).toBe(0);
    expect(comparePerception(undefined, truth)).toBeNull();
    expect(comparePerception({ turn: 1 }, { inGame: false })).toBeNull();
  });

  it("knows every era from the content file, the 2025-2027 game's included (#1238)", () => {
    expect(eraWords([{ id: "era-2", label: "Era 2", name: "The Shock" }])).toEqual({
      "era-2": ["2", "two", "ii", "shock"],
    });
    const future = game({ turn: 1, era: "future", score: 0, escalation: 1 });
    expect(comparePerception({ era: "the future" }, future)?.fields["era"]?.match).toBe(true);
    expect(comparePerception({ era: "Era 3, the Fracture" }, future)?.fields["era"]?.match).toBe(false);
    const third = game({ turn: 8, era: "era-3", score: 0, escalation: 1 });
    expect(comparePerception({ era: "The Fracture" }, third)?.fields["era"]?.match).toBe(true);
  });

  it("reads the score track from the human's side", () => {
    expect(whoWasAhead(-3, "lio")).toBe("me");
    expect(whoWasAhead(-3, "sae")).toBe("them");
    expect(whoWasAhead(0, "sae")).toBe("even");
    expect(firstNumber("about -4 points")).toBe(-4);
    expect(firstNumber("none")).toBeNull();
  });
});

describe("a round's signals", () => {
  it("sums who reached each milestone, the median step, the furthest turn and the stalls", () => {
    const a = computeSignals(run);
    const b: RunSignals = { arc: { inGame: 5, firstAnswer: 12, furthestTurn: 1 }, noEffectShare: 0.1, stalls: 2 };
    const r = roundArc([a, b, null]);
    expect(r.reached["inGame"]).toEqual({ testers: 2, of: 2, medianStep: 4 });
    expect(r.reached["gameOver"]).toEqual({ testers: 1, of: 2, medianStep: 11 });
    expect(r.furthestTurn).toEqual({ median: 2, max: 3 });
    expect(r.stalls).toBe(3);
  });

  it("keeps only what two or more runs share, and counts each run once", () => {
    const fields = (turn: boolean | null, era: boolean) => ({
      fields: { turn: { match: turn }, era: { match: era } },
    });
    const stall = (screen: string) => ({ from: 1, to: 4, length: 3, screen, inputs: [] });
    const runs: (RunSignals | null)[] = [
      {
        noEffect: [
          { input: "click on game", count: 4 },
          { input: "press 1 on game", count: 1 },
        ],
        stalls: [stall("dialog: Details"), stall("dialog: Details")],
        perception: fields(false, true),
        arc: { ended: "quit", humanWon: false },
        debrief: { keep_playing: "maybe" },
      },
      {
        noEffect: [{ input: "click on game", count: 1 }],
        stalls: [stall("dialog: Details")],
        perception: fields(false, false),
        arc: { ended: "game over", humanWon: true },
        debrief: { keep_playing: "no" },
      },
      { noEffect: [], stalls: [], perception: fields(null, true), arc: { ended: "game over", humanWon: false } },
      null,
    ];
    const a = roundAgreement(runs);
    expect(a.runs).toBe(3);
    expect(a.noEffect).toEqual([{ input: "click on game", runs: 2 }]);
    expect(a.stallScreens).toEqual([{ screen: "dialog: Details", runs: 2 }]);
    expect(a.misread).toEqual({ turn: { wrong: 2, answered: 2 }, era: { wrong: 1, answered: 3 } });
    expect(a.ended).toEqual({ quit: 1, "game over": 2 });
    expect(a.humanWon).toEqual({ false: 2, true: 1 });
    expect(a.keepPlaying).toEqual({ maybe: 1, no: 1 });
  });
});
