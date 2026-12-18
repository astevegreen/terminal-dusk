// A4 (#1164): Medium values an intervention over every draw its own Contingency deck can give, weighted by chance,
// not by the one order a guess put the deck in; so its menu answer does not change with the guess.
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { PlayerView, Side } from "@terminal-dusk/engine";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { bestScored, scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame, pastOpening } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { once, WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

const rules = FIRST_DECK_RULESET;
const GUESSES = 8;
const MENUS = 8;
/** Menus, past the first MENUS, whose cards in play draw after the action: at least one is checked. */
const DRAWING_MENUS = 2;
/** Medium without its noise, so only the guess could change an answer. */
const QUIET = { ...MEDIUM_WEIGHTS, noise: 0 };

/** Whether a card in play in `state` (both opening cards, say) draws a Contingency number in its own program. */
function cardDraws(state: TestState): boolean {
  return state.public.inPlay.some((id) => {
    const card = rules.cards.find((c) => c.id === id);
    return card !== undefined && JSON.stringify(card.effect).includes('"drawContingency"');
  });
}

/**
 * The first MENUS action menus that offer an intervention in an Easy-v-Easy six-region game, with who was asked, and
 * the first DRAWING_MENUS more among them whose cards in play draw a Contingency number after the action (cardDraws).
 */
const menus = once(() => {
  const found: { state: TestState; side: Side }[] = [];
  let drawing = 0;
  playEasy(rules, pastOpening(rules, newSixRegionMapGame(3)), EASY_WEIGHTS, seededRandom(3), {
    mostAnswers: 5000,
    applied: (before) => {
      const d = before.public.pending.find((p) => p.kind === "chooseAction");
      const offers = d !== undefined && "actions" in d.options && d.options.actions.includes("intervene");
      if (!offers) return;
      const draws = cardDraws(before);
      if (found.length < MENUS || (draws && drawing < DRAWING_MENUS)) {
        found.push({ state: before, side: d.side });
        if (draws) drawing++;
      }
    },
  });
  return found;
});

/** The Medium scores of the actions (intervene, realign, place, ...) in `view` for `side`, with one guess. */
const actionScores = (view: PlayerView, side: Side, seed: number): number[] =>
  scoredAnswers(rules, view, side, QUIET, seededRandom(seed))!
    .filter((s) => s.answer.kind === "chooseAction")
    .map((s) => s.score);

describe("Medium's intervention value (#1164)", () => {
  it(
    "scores each action the same whatever the guess, a realignment's draws and a card in play's later draw weighed too, so its pick never flips with the guess",
    () => {
      expect(menus().length).toBeGreaterThanOrEqual(MENUS);
      expect(menus().some(({ state }) => cardDraws(state))).toBe(true);
      expect(
        menus().some(({ state }) => {
          const d = state.public.pending.find((p) => p.kind === "chooseAction")!;
          return "actions" in d.options && d.options.actions.includes("realign");
        }),
      ).toBe(true);
      for (const { state, side } of menus()) {
        const view = viewFor(state, side);
        const first = actionScores(view, side, 1);
        expect(first.length).toBeGreaterThan(0);
        expect(first.every(Number.isFinite)).toBe(true);
        for (let seed = 2; seed <= GUESSES; seed++) {
          for (const [k, score] of actionScores(view, side, seed).entries()) expect(score).toBeCloseTo(first[k]!);
        }
        const answers = new Set(
          Array.from({ length: GUESSES }, (_, i) => {
            const scored = scoredAnswers(rules, view, side, QUIET, seededRandom(100 + i))!;
            return JSON.stringify(bestScored(scored));
          }),
        );
        expect(answers.size).toBe(1);
        expect(legalAnswers(rules, state, side)).toContainEqual(JSON.parse([...answers][0]!));
      }
    },
    WHOLE_GAMES_MS,
  );
});
