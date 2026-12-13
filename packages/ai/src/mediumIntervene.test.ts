// A4 (#1164): Medium values an intervention over every draw its own Contingency deck can give, weighted by chance,
// not by the one order a guess put the deck in; so its menu answer does not change with the guess.
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Side } from "@terminal-dusk/engine";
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
/** Medium without its noise, so only the guess could change an answer. */
const QUIET = { ...MEDIUM_WEIGHTS, noise: 0 };

/**
 * Whether a card in play in `state` (both opening cards, say) draws a Contingency number in its own program, which a
 * guess also orders: then a menu's value can still turn on the guess after the intervention's own draw, so such menus
 * are left out.
 */
function cardDraws(state: TestState): boolean {
  return state.public.inPlay.some((id) => {
    const card = rules.cards.find((c) => c.id === id);
    return card !== undefined && JSON.stringify(card.effect).includes('"drawContingency"');
  });
}

/**
 * The first MENUS action menus that offer an intervention in an Easy-v-Easy six-region game, with who was asked,
 * whose cards in play draw nothing themselves (cardDraws).
 */
const menus = once(() => {
  const found: { state: TestState; side: Side }[] = [];
  playEasy(rules, pastOpening(rules, newSixRegionMapGame(3)), EASY_WEIGHTS, seededRandom(3), {
    mostAnswers: 5000,
    applied: (before) => {
      const d = before.public.pending.find((p) => p.kind === "chooseAction");
      const offers = d !== undefined && "actions" in d.options && d.options.actions.includes("intervene");
      if (offers && !cardDraws(before) && found.length < MENUS) found.push({ state: before, side: d.side });
    },
  });
  return found;
});

const isRealign = (answer: AnswerValue): boolean => answer.kind === "chooseAction" && answer.action === "realign";

/** The Medium scores of the intervene answers in `view` for `side`, with one guess. */
const interveneScores = (view: PlayerView, side: Side, seed: number): number[] =>
  scoredAnswers(rules, view, side, QUIET, seededRandom(seed))!
    .filter((s) => s.answer.kind === "chooseAction" && s.answer.action === "intervene")
    .map((s) => s.score);

describe("Medium's intervention value (#1164)", () => {
  it(
    "scores each intervention the same whatever the guess, so whether and where it intervenes never flips with the guess",
    () => {
      expect(menus()).toHaveLength(MENUS);
      for (const { state, side } of menus()) {
        const view = viewFor(state, side);
        const first = interveneScores(view, side, 1);
        expect(first.length).toBeGreaterThan(0);
        expect(first.every(Number.isFinite)).toBe(true);
        for (let seed = 2; seed <= GUESSES; seed++) {
          for (const [k, score] of interveneScores(view, side, seed).entries()) expect(score).toBeCloseTo(first[k]!);
        }
        // A realignment still rests on one guessed draw (docs/follow-ups.md), so the pick is compared without it.
        const answers = new Set(
          Array.from({ length: GUESSES }, (_, i) => {
            const scored = scoredAnswers(rules, view, side, QUIET, seededRandom(100 + i))!;
            return JSON.stringify(bestScored(scored.filter((s) => !isRealign(s.answer))));
          }),
        );
        expect(answers.size).toBe(1);
        expect(legalAnswers(rules, state, side)).toContainEqual(JSON.parse([...answers][0]!));
      }
    },
    WHOLE_GAMES_MS,
  );
});
