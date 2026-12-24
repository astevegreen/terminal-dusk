// Medium counts the score track (card overhaul, #1106): an answer that moves the track is worth the move, in region
// points, on top of the board it leaves. The track is counted once: worth.ts adds it to boardValue, which never holds
// it, so the lead card's look and Hard's playouts, which add it themselves, do not count it twice.
import { isBattleground, SIDES, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Ruleset, Side, Step } from "@terminal-dusk/engine";
import { TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { boardValue } from "./evaluate.ts";
import { scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { rollout } from "./rollout.ts";
import { crisisCost } from "./safety.ts";
import { newSixRegionMapGame, testMap } from "./test/mapGames.ts";
import { firstWaiting, playEasy } from "./test/playEasy.ts";
import { applyTo, dealGame, ninetyCards } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";
import { CRISIS_ON_BOARD, crisisBeyondScore, leanAfter, scoreLean, standingValue } from "./worth.ts";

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

  /** `state` with `side`'s Contingency deck drawing `first` and then `second`. */
  const drawing = (state: TestState, side: Side, first: number, second: number): TestState => {
    const rest = [...state.secret.contingency[side]];
    for (const n of [first, second]) rest.splice(rest.indexOf(n), 1);
    const contingency = { ...state.secret.contingency, [side]: [first, second, ...rest] };
    return { ...state, secret: { ...state.secret, contingency } };
  };

  it("an answer that moves the track is worth its real move, a crisis's loss counted once", () => {
    // At Escalation 5 an intervention in a battleground is the side's own crisis: the track moves by a second draw.
    let checked = 0;
    for (const side of SIDES) {
      const menu = at(firstWaiting(rules, start(2), QUIET, seededRandom(2), "chooseAction", side), 0);
      const state: TestState = {
        ...menu,
        public: { ...menu.public, escalation: 5 },
        private: { ...menu.private, [side]: { ...menu.private[side], hand: [] } },
      };
      const { id } = state.public.pending[0]!;
      const deck = state.public.contingency[side].left;
      const mean = deck.reduce((a, b) => a + b, 0) / deck.length;
      for (const { answer, score } of scores(viewFor(state, side), side)) {
        if (answer.kind !== "chooseAction" || answer.action !== "intervene") continue;
        if (!isBattleground(state.public, answer.country)) continue;
        // Every ordered pair of draws from the deck, as likely as each other.
        const pairs = deck.flatMap((a, i) => deck.filter((_, j) => j !== i).map((b) => [a, b] as const));
        const worths = pairs.map(([a, b]) => {
          const after = applyTo(rules, drawing(state, side, a, b), { decisionId: id, side, value: answer }).state;
          expect(after.public.score).toBe(side === "lio" ? b : -b);
          return boardValue(after.public, side, QUIET) - QUIET.region * b;
        });
        const expected = worths.reduce((a, b) => a + b, 0) / worths.length;
        const beyond = CRISIS_ON_BOARD + (QUIET.crisis - QUIET.region) * mean;
        expect(score).toBeCloseTo(expected - beyond);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("the turn's own count moves no answer's score: the rival's coming credibility gap changes nothing", () => {
    // On SAE's last play an intervention may end the turn at once, with LIO's gap; a placement of several points can't.
    let reached = 0;
    const last = (d: TestState) => d.public.playsMade === 2 * d.public.playsPerTurn && d.public.turn < d.public.turns;
    playEasy(FIRST_DECK_RULESET, newSixRegionMapGame(1), QUIET, seededRandom(1), {
      applied: (before) => {
        const { credibility, pending } = before.public;
        const asked = pending.find((d) => d.kind === "chooseAction" && d.side === "sae");
        if (asked === undefined || !last(before) || credibility === undefined) return;
        // Escalation 1 all turn, so each side owes points (LIO has spent `lio`), and no trigger acts before the count.
        const credibilityTurn = { highest: 1, answered: [...SIDES], target: [...SIDES], excused: [] };
        const spent = (lio: number): TestState => {
          const pub = { ...before.public, triggers: [], escalation: 1, credibility: { sae: 20, lio }, credibilityTurn };
          return { ...before, public: pub };
        };
        const score = (state: TestState) =>
          scoredAnswers(FIRST_DECK_RULESET, viewFor(state, "sae"), "sae", QUIET, seededRandom(5))!;
        const paid = score(spent(20));
        score(spent(0)).forEach((s, i) => {
          expect(s.score).toBeCloseTo(paid[i]!.score);
          const answer = { decisionId: asked.id, side: "sae" as const, value: s.answer };
          if (applyTo(FIRST_DECK_RULESET, spent(0), answer).events.some((e) => e.kind === "credibilityGap")) reached++;
        });
      },
    });
    expect(reached).toBeGreaterThan(0);
  });

  it("an era's scoring is left out too, and a crisis is charged in full where no track moves", () => {
    const pub = at(start(1), 2).public;
    const moved = (from: number, to: number) => ({ kind: "scoreChanged", visibility: "public", from, to }) as const;
    const scored = { kind: "regionScored", visibility: "public", region: "europe", lio: 0, sae: 4 } as const;
    // The answer moves the track from 2 to 3; the era's scoring then takes it to 7.
    const events = [moved(2, 3), scored, moved(3, 7)];
    expect(SIDES.map((side) => leanAfter(pub, events, side))).toEqual([-3, 3]);
    const unscored = { ...pub };
    delete unscored.score;
    for (const side of SIDES) {
      const loss = crisisCost(pub, side);
      expect(crisisBeyondScore(pub, side, QUIET)).toBeCloseTo((QUIET.crisis - QUIET.region) * loss);
      expect(crisisBeyondScore(unscored, side, QUIET)).toBeCloseTo(QUIET.crisis * loss);
    }
  });
});
