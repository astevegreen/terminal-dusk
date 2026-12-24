// Medium counts the score track (card overhaul, #1106): an answer that moves the track is worth the move, in region
// points, on top of the board it leaves. The track is counted once: worth.ts adds it to boardValue, which never holds
// it, so the lead card's look and Hard's playouts, which add it themselves, do not count it twice.
import { SIDES, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, GameEvent, PlayerView, Ruleset, Side, Step } from "@terminal-dusk/engine";
import { TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { describe, expect, it } from "vitest";
import { gapCost, gapsCost } from "./credibility.ts";
import { boardValue } from "./evaluate.ts";
import { scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { rollout } from "./rollout.ts";
import { newSixRegionMapGame, testMap } from "./test/mapGames.ts";
import { firstWaiting } from "./test/playEasy.ts";
import { dealGame, ninetyCards } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";
import { crisisBeyondScore, scoreLean, standingValue } from "./worth.ts";

const QUIET = { ...MEDIUM_WEIGHTS, noise: 0 };
/** Every third card asks LIO a yes/no; the rest spend 1 point for each side. */
const rules: Ruleset = ninetyCards("ai-score-test", "s", (i): Step[] =>
  i % 3 === 0
    ? [{ op: "choose", who: "lio", decision: { kind: "yesNo" }, bind: "a" }]
    : [
        { op: "spendPoints", side: "lio", amount: 1 },
        { op: "spendPoints", side: "sae", amount: 1 },
      ],
);
const start = (seed: number): TestState =>
  dealGame(rules, "ai-score", seed, 4, { firstEra: TEST_MAP_SCENARIO.firstEra!, map: testMap() });

/** `state` with the score track at `score`. */
const at = <T extends { public: PlayerView["public"] }>(state: T, score: number): T => ({
  ...state,
  public: { ...state.public, score },
});
const scores = (view: PlayerView, side: Side, weights = QUIET): { answer: AnswerValue; score: number }[] =>
  scoredAnswers(rules, view, side, weights, seededRandom(5))!;

describe("the score track in Medium's answers", () => {
  it("a placement's score rises by exactly one region weight for each step the track leans the side's way", () => {
    for (const side of SIDES) {
      const state = firstWaiting(rules, start(2), QUIET, seededRandom(2), "placeInfluence", side);
      const even = scores(viewFor(at(state, 0), side), side);
      const ahead = scores(viewFor(at(state, side === "lio" ? -2 : 2), side), side);
      expect(even.length).toBeGreaterThan(0);
      // Once is 2 x region; counted twice (in boardValue as well) it would be 4 x region.
      even.forEach((e, i) => expect(ahead[i]!.score - e.score).toBeCloseTo(2 * MEDIUM_WEIGHTS.region));
    }
  });

  it("the board's own value never holds the score, so nothing that adds the score counts it twice", () => {
    const state = start(3);
    for (const side of SIDES) {
      for (const score of [-5, 0, 7]) {
        const pub = at(state, score).public;
        expect(boardValue(pub, side, QUIET)).toBeCloseTo(boardValue(at(state, 0).public, side, QUIET));
        expect(standingValue(pub, side, QUIET) - boardValue(pub, side, QUIET)).toBeCloseTo(
          QUIET.region * scoreLean(pub, side),
        );
      }
    }
  });

  it("a playout still counts only the track's move, so where the track started makes no difference", () => {
    const state = firstWaiting(rules, start(2), QUIET, seededRandom(2), "placeInfluence", "lio");
    const answer = scores(viewFor(state, "lio"), "lio")[0]!.answer;
    const value = (score: number) => rollout(rules, at(state, score), "lio", answer, QUIET, 0, seededRandom(1)).value;
    expect(value(3)).toBeCloseTo(value(0));
  });

  it("a crisis costs weights.crisis for each point drawn in all: the score's move, then the rest", () => {
    const pub = start(1).public;
    const left = pub.contingency.lio.left;
    const mean = left.reduce((a, b) => a + b, 0) / left.length;
    expect(crisisBeyondScore(pub, "lio", QUIET) + QUIET.region * mean).toBeCloseTo(QUIET.crisis * mean);
  });

  it("a credibility gap that already moved the score costs, move included, what one still ahead costs", () => {
    const pub = newSixRegionMapGame(1).public;
    const gap = pub.map!.credibility!.gap;
    const events: GameEvent[] = [{ kind: "credibilityGap", visibility: "public", side: "sae", required: 2, spent: 0 }];
    expect(gapsCost(events, pub, "sae", QUIET) + QUIET.region * gap).toBeCloseTo(gapCost(pub, QUIET));
    expect(gapsCost(events, pub, "lio", QUIET)).toBe(0);
  });
});
