// Every tier in a game with hands of 6, a lead card and 3 plays a turn, as Test mode plays it (#1267, #1106): no turn
// may be taken to be a hand of 8 and 2 plays. The real first deck on the six-region map, both sides alike.
// command.test.ts has the bonus of Unified command at 3 plays.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { easyAnswer } from "./easy.ts";
import { hardAnswer } from "./hard.ts";
import { mediumAnswer } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { forcedCrisis } from "./safety.ts";
import { escalationRuleset, newMapGame, newSixRegionMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import type { EasyOptions } from "./test/playEasy.ts";
import { WHOLE_GAMES_MS } from "./test/shared.ts";
import type { Weights } from "./types.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/** Hard's search kept small, so its game takes seconds. */
const SMALL_SEARCH = { ...HARD_WEIGHTS, guesses: 1, candidates: 2 };
const TIERS: [string, Weights, EasyOptions["answerWith"]][] = [
  ["Easy", EASY_WEIGHTS, easyAnswer],
  ["Medium", MEDIUM_WEIGHTS, mediumAnswer],
  ["Hard", SMALL_SEARCH, hardAnswer],
];

describe("the AI with hands of 6, a lead card and 3 plays a turn", () => {
  it("sees that two safe cards last for 2 plays but not for 3, when any other card brings its own crisis", () => {
    const { public: pub } = newMapGame(1);
    // SAE after its lead card: three LIO cards that each raise Escalation by 1, and two SAE cards with no event.
    const hand = ["x1", "x4", "x7", "x5", "x11"];
    const forced = (playsPerTurn: number, playsMade = 0) =>
      forcedCrisis(escalationRuleset, { ...pub, escalation: 5, playsMade, playsPerTurn }, hand, "sae");
    expect([forced(2), forced(3)]).toEqual([false, true]);
    // With one play of the 3 made, two are left.
    expect(forced(3, 2)).toBe(false);
  });

  it.each(TIERS)(
    "%s plays a whole game on both sides: every answer legal, 3 plays a side each full turn, and the game ends",
    (tier, weights, answerWith) => {
      const start = newSixRegionMapGame(1, { handSize: 6, playsPerTurn: 3 });
      const plays = new Map<string, number>();
      const count = (key: string) => plays.set(key, (plays.get(key) ?? 0) + 1);
      const final = playEasy(FIRST_DECK_RULESET, start, weights, seededRandom(1), {
        name: `${tier}'s game`,
        mostAnswers: 2_000,
        ...(answerWith ? { answerWith } : {}),
        applied: (before, _after, _events, answer) => {
          if (!("value" in answer)) return;
          // Hypersonics' extra play is asked as `extraPlay`, so it is not one of the 3.
          const asked = before.public.pending.find((d) => d.id === answer.decisionId)?.kind;
          if (asked === "playCardAs") count(`${before.public.turn} ${answer.side}`);
          if (asked === "chooseCard") expect(before.private[answer.side].hand).toHaveLength(6);
        },
      });
      // The last turn may stop early, when a score or a crisis ends the game.
      for (let turn = 1; turn < final.public.turn; turn++) {
        expect([plays.get(`${turn} lio`), plays.get(`${turn} sae`)]).toEqual([3, 3]);
      }
      expect(final.public.turn).toBeGreaterThan(1);
    },
    // Hard takes 10 s here even with its small search.
    3 * WHOLE_GAMES_MS,
  );
});
