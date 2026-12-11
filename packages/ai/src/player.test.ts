import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { easyAnswer } from "./easy.ts";
import { createAiWorkerHandler, createEasyPlayer, createHardPlayer, createMediumPlayer } from "./player.ts";
import { createTutorialPlayer } from "./player.ts";
import type { AiRequest } from "./player.ts";
import { seededRandom } from "./random.ts";
import { newGame, ruleset } from "./test/testGames.ts";
import { EASY_WEIGHTS, TUTORIAL_WEIGHTS } from "./weights/easy.ts";

const view = viewFor(newGame(7), "lio");
const ASKS = 12;

/** Several equal-scoring answers: the first card in hand could be any with the same printed ops. */
function ask(player: (v: typeof view) => AnswerValue | null): (AnswerValue | null)[] {
  return Array.from({ length: ASKS }, () => player(view));
}

describe("the Easy player", () => {
  it("gives the same answers to the same views for the same seed", () => {
    expect(ask(createEasyPlayer(ruleset, "lio", 3))).toEqual(ask(createEasyPlayer(ruleset, "lio", 3)));
  });

  it("can give different answers for different seeds", () => {
    const runs = [1, 2, 3, 4, 5, 6].map((seed) => JSON.stringify(ask(createEasyPlayer(ruleset, "lio", seed))));
    expect(new Set(runs).size).toBeGreaterThan(1);
  });

  it("keeps its noise going between calls instead of restarting", () => {
    const answers = ask(createEasyPlayer(ruleset, "lio", 5));
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBeGreaterThan(1);
    const random = seededRandom(5);
    const reference = Array.from({ length: ASKS }, () => easyAnswer(ruleset, view, "lio", EASY_WEIGHTS, random));
    expect(answers).toEqual(reference);
  });
});

describe("the AI worker handler", () => {
  const start = (seed: number): AiRequest => ({ kind: "start", ruleset, side: "lio", seed });
  const askAll = (handler: ReturnType<typeof createAiWorkerHandler>) =>
    Array.from({ length: ASKS }, (_, id) => handler({ kind: "answer", id, view }));

  it("answers with the request's id", () => {
    const handler = createAiWorkerHandler();
    expect(handler(start(1))).toBeNull();
    const response = handler({ kind: "answer", id: 42, view });
    expect(response?.kind).toBe("answer");
    expect(response?.id).toBe(42);
    expect(response?.value).not.toBeNull();
  });

  it("gives value null for an answer before any start", () => {
    expect(createAiWorkerHandler()({ kind: "answer", id: 9, view })).toEqual({ kind: "answer", id: 9, value: null });
  });

  it("answers value null, never throwing, when the player throws on a view, and still answers the next view", () => {
    const handler = createAiWorkerHandler();
    handler(start(1));
    const broken = { ...view, public: undefined } as unknown as typeof view;
    expect(handler({ kind: "answer", id: 5, view: broken })).toEqual({ kind: "answer", id: 5, value: null });
    expect(handler({ kind: "answer", id: 6, view })?.value).not.toBeNull();
  });

  it("a start that throws leaves no player, so answers come back null instead of the worker failing", () => {
    const handler = createAiWorkerHandler();
    expect(handler({ kind: "start", ruleset: undefined as never, side: "lio", seed: 1, tier: "hard" })).toBeNull();
    expect(handler({ kind: "answer", id: 2, view })).toEqual({ kind: "answer", id: 2, value: null });
  });

  it("gives the same values as createEasyPlayer with the same seed", () => {
    const handler = createAiWorkerHandler();
    handler(start(8));
    expect(askAll(handler).map((r) => r?.value)).toEqual(ask(createEasyPlayer(ruleset, "lio", 8)));
  });

  it("restarts the noise on a second start with the same seed", () => {
    const handler = createAiWorkerHandler();
    handler(start(8));
    const first = askAll(handler);
    handler(start(8));
    expect(askAll(handler)).toEqual(first);
  });

  it("follows the new seed after a second start with a new seed", () => {
    const handler = createAiWorkerHandler();
    handler(start(8));
    askAll(handler);
    handler(start(21));
    expect(askAll(handler).map((r) => r?.value)).toEqual(ask(createEasyPlayer(ruleset, "lio", 21)));
  });
});

describe("the tutorial's Easy player (#1090)", () => {
  it("is Easy with the tutorial's weights: the same, except that it places by chance, not by board value", () => {
    expect(TUTORIAL_WEIGHTS).toEqual({ ...EASY_WEIGHTS, place: 0 });
    const random = seededRandom(4);
    const reference = Array.from({ length: ASKS }, () => easyAnswer(ruleset, view, "lio", TUTORIAL_WEIGHTS, random));
    expect(ask(createTutorialPlayer(ruleset, "lio", 4))).toEqual(reference);
  });

  it("is what the worker handler makes when the start asks for the tutorial style; Medium ignores the style", () => {
    const handler = createAiWorkerHandler();
    handler({ kind: "start", ruleset, side: "lio", seed: 4, style: "tutorial" });
    const replies = Array.from({ length: ASKS }, (_, id) => handler({ kind: "answer", id, view }));
    expect(replies.map((r) => r?.value)).toEqual(ask(createTutorialPlayer(ruleset, "lio", 4)));
    handler({ kind: "start", ruleset, side: "lio", seed: 1, tier: "medium", style: "tutorial" });
    const medium = Array.from({ length: ASKS }, (_, id) => handler({ kind: "answer", id, view }));
    expect(medium.map((r) => r?.value)).toEqual(ask(createMediumPlayer(ruleset, "lio", 1)));
  });
});

describe("the Medium player", () => {
  it("answers legally, and the worker handler makes a Medium player only when asked for the medium tier", () => {
    const state = newGame(7);
    const player = createMediumPlayer(ruleset, "lio", 1);
    expect(legalAnswers(ruleset, state, "lio")).toContainEqual(player(view));
    const handler = createAiWorkerHandler();
    handler({ kind: "start", ruleset, side: "lio", seed: 1, tier: "medium" });
    const replies = Array.from({ length: ASKS }, (_, id) => handler({ kind: "answer", id, view }));
    expect(replies.map((r) => r?.id)).toEqual(Array.from({ length: ASKS }, (_, id) => id));
    // The same answers, in order, as a Medium player made with the same seed: the handler made a Medium player.
    expect(replies.map((r) => r?.value)).toEqual(ask(createMediumPlayer(ruleset, "lio", 1)));
  });
});

describe("the Hard player", () => {
  it("answers legally, and the worker handler makes a Hard player when asked for the hard tier", () => {
    const state = newGame(7);
    const player = createHardPlayer(ruleset, "lio", 1);
    expect(legalAnswers(ruleset, state, "lio")).toContainEqual(player(view));
    const handler = createAiWorkerHandler();
    handler({ kind: "start", ruleset, side: "lio", seed: 1, tier: "hard" });
    const reply = handler({ kind: "answer", id: 9, view });
    expect(reply?.id).toBe(9);
    expect(reply?.value).toEqual(createHardPlayer(ruleset, "lio", 1)(view));
  });

  it("reads the clock the worker handler was given, and only that one", () => {
    let readings = 0;
    const handler = createAiWorkerHandler({ now: () => readings++ });
    handler({ kind: "start", ruleset, side: "lio", seed: 1, tier: "hard" });
    const reply = handler({ kind: "answer", id: 1, view });
    expect(legalAnswers(ruleset, newGame(7), "lio")).toContainEqual(reply?.value);
    expect(readings).toBeGreaterThan(0);
  });
});
