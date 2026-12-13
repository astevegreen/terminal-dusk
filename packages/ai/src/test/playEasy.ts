// Test helper: plays a whole game with Easy on both sides, checking every answer against the real state.
import { legalAnswers, SIDES, viewFor } from "@terminal-dusk/engine";
import type { Answer, AnswerValue, GameEvent, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { expect } from "vitest";
import { easyAnswer } from "../easy.ts";
import type { Weights } from "../types.ts";
import { applyTo } from "./testGames.ts";
import type { TestState } from "./testGames.ts";

/** More answers than any test game needs; past it the game is taken not to end. */
const MOST_ANSWERS = 500;

export type EasyOptions = {
  /** The tier that answers (easyAnswer if not given); its answers are checked the same way. */
  answerWith?: (
    rules: Ruleset,
    view: PlayerView,
    side: Side,
    weights: never,
    random: () => number,
  ) => AnswerValue | null;
  /** Names the game in the "did not end" error. */
  name?: string;
  /** The most answers the game may take (MOST_ANSWERS if not given); still going after them, it did not end. */
  mostAnswers?: number;
  /** Called with the milliseconds each answer took. */
  timed?: (ms: number) => void;
  /** Called after each answer with the state it answered, the state after it, the events it made and the answer. */
  applied?: (before: TestState, after: TestState, events: GameEvent[], answer: Answer) => void;
};

/**
 * Plays `state` to its end with Easy on both sides: each step a random waiting side answers, and the answer
 * must be non-null and one of the real state's legal answers. Returns the last state. Throws "did not end"
 * when the game is still going after the most answers allowed.
 */
export function playEasy(
  rules: Ruleset,
  start: TestState,
  weights: Weights,
  random: () => number,
  options: EasyOptions = {},
): TestState {
  const mostAnswers = options.mostAnswers ?? MOST_ANSWERS;
  let state = start;
  let answers = 0;
  while (state.public.status.kind === "active") {
    if (answers === mostAnswers) throw new Error(`${options.name ?? "the game"} did not end`);
    answers++;
    const before = state;
    const waiting = SIDES.filter((side) => before.public.pending.some((d) => d.side === side));
    const side = waiting[Math.floor(random() * waiting.length)]!;
    const started = Date.now();
    const value = (options.answerWith ?? easyAnswer)(rules, viewFor(before, side), side, weights as never, random);
    options.timed?.(Date.now() - started);
    expect(value).not.toBeNull();
    expect(legalAnswers(rules, before, side)).toContainEqual(value);
    const decision = before.public.pending.find((d) => d.side === side)!;
    const answer: Answer = { decisionId: decision.id, side, value: value! };
    const after = applyTo(rules, before, answer);
    options.applied?.(before, after.state, after.events, answer);
    state = after.state;
  }
  return state;
}

/**
 * The first state of an Easy game (played as playEasy plays it) where `side` waits on a `kind` decision. Throws when
 * the game never gets there.
 */
export function firstWaiting(
  rules: Ruleset,
  start: TestState,
  weights: Weights,
  random: () => number,
  kind: string,
  side: Side,
): TestState {
  let state: TestState | null = null;
  playEasy(rules, start, weights, random, {
    applied: (before) => {
      if (state === null && before.public.pending.some((d) => d.kind === kind && d.side === side)) state = before;
    },
  });
  const found = state as TestState | null;
  if (found === null) throw new Error(`no ${side} ${kind} decision in the game`);
  return found;
}
