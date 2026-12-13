// A5 (#1164): Easy never picks a card that would be its own Escalation crisis while a safe answer is legal
// (Decision 8: no tier loses to its own tension-track blunder), and still answers when every answer is one.
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardId } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { easyAnswer } from "./easy.ts";
import { seededRandom } from "./random.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";

// escalationRuleset (mapGames.ts): x25 is LIO's, 4 ops, and raises Escalation by 1; x20 is SAE's, 4 ops, and raises it
// by 2; x3 (neutral, 2 ops) lowers it by 1; x6 and x12 (neutral, 0 and 1 ops) do nothing.
const RAISERS = ["x25", "x20"];
const SAFE = ["x6", "x12", "x3"];
const SEEDS = 60;

/** A map game at its first opening pick, Escalation at `level`, LIO holding `hand` (taken out of every other place). */
function pickGame(level: number, hand: CardId[]): TestState {
  const state = JSON.parse(JSON.stringify(newMapGame(2))) as TestState;
  const out = (ids: CardId[]) => ids.filter((id) => !hand.includes(id));
  state.secret.deck = out([...state.secret.deck, ...state.private.lio.hand]).slice(0, state.secret.deck.length);
  state.private.sae.hand = out(state.private.sae.hand);
  state.private.lio.hand = [...hand];
  state.public.escalation = level;
  return state;
}

/** Easy's opening pick for LIO in `state`, one per seed. */
function picks(state: TestState): CardId[] {
  const view = viewFor(state, "lio");
  return Array.from({ length: SEEDS }, (_, i) => {
    const value = easyAnswer(escalationRuleset, view, "lio", EASY_WEIGHTS, seededRandom(i + 1)) as AnswerValue;
    expect(legalAnswers(escalationRuleset, state, "lio")).toContainEqual(value);
    return value.kind === "chooseCard" ? value.card : "";
  });
}

describe("Easy and its own Escalation crises (#1164)", () => {
  it("never picks a card whose event raises Escalation to 6 while it holds a safe one", () => {
    const picked = picks(pickGame(5, [...RAISERS, ...SAFE]));
    expect(picked.filter((id) => RAISERS.includes(id))).toEqual([]);
    // The noise still decides among the safe cards: Easy plays loosely, not like Medium.
    expect(new Set(picked).size).toBeGreaterThan(1);
  });

  it("may pick the same cards when Escalation is low enough that they are safe", () => {
    const picked = picks(pickGame(1, [...RAISERS, ...SAFE]));
    expect(picked.some((id) => RAISERS.includes(id))).toBe(true);
  });

  it("still answers when every card it holds would be its own crisis", () => {
    const picked = picks(pickGame(5, RAISERS));
    expect(picked.every((id) => RAISERS.includes(id))).toBe(true);
  });
});
