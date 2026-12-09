// Medium's look-ahead for crises (follow-up of #926): the cards it must still play this turn, taken together, and a
// crisis its action causes before a placement that comes after it.
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { mediumAnswer } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { applyTo } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/** Every state of seeded Easy games on the test map where `side` (any side when left out) has an action menu. */
function actionMenus(seeds: number, side?: "lio" | "sae"): TestState[] {
  const menus: TestState[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    playEasy(escalationRuleset, newMapGame(seed), MEDIUM_WEIGHTS, seededRandom(seed), {
      applied: (before) => {
        if (before.public.pending.some((d) => d.kind === "chooseAction" && (side === undefined || d.side === side)))
          menus.push(before);
      },
    });
  }
  return menus;
}

const answerFor = (state: TestState, side: "lio" | "sae", seed: number): AnswerValue =>
  mediumAnswer(escalationRuleset, viewFor(state, side), side, MEDIUM_WEIGHTS, seededRandom(seed))!;

describe("Medium's crisis look-ahead", () => {
  it("at Escalation 3, holding two of LIO's +1 cards for two plays left, SAE picks no action that raises it to 4", () => {
    // x1 and x7 are LIO's cards and each raises Escalation by 1; their events run even when SAE plays them for points.
    // From 4 the first takes Escalation to 5 and the second to 6: a crisis SAE cannot avoid, though each card alone
    // looks safe at 4. An intervention in a battleground is such a raise. Two plays a turn, none made, so after this
    // action SAE still owes the plays at counts 1 and 3.
    let checked = 0;
    actionMenus(6, "sae").forEach((menu, i) => {
      const decision = menu.public.pending.find((d) => d.kind === "chooseAction")!;
      const state: TestState = {
        ...menu,
        public: { ...menu.public, escalation: 3, playsPerTurn: 2, playsMade: 0 },
        private: { ...menu.private, sae: { ...menu.private.sae, hand: ["x1", "x7"] } },
      };
      const raises = (value: AnswerValue): boolean =>
        applyTo(escalationRuleset, state, { decisionId: decision.id, side: "sae", value }).state.public.escalation! >=
        4;
      const legal = legalAnswers(escalationRuleset, state, "sae");
      if (!legal.some(raises) || legal.every(raises)) return;
      checked++;
      expect(raises(answerFor(state, "sae", i + 1))).toBe(false);
    });
    expect(checked).toBeGreaterThan(0);
  });

  it("does not take an action that causes a crisis because a turn-end placement follows it", () => {
    // The action is the turn's last play, and a turn-end trigger then has the same side place 1 point of influence.
    // Medium looks on to that placement; the crisis the action itself caused still counts.
    let checked = 0;
    actionMenus(6).forEach((menu, i) => {
      const decision = menu.public.pending.find((d) => d.kind === "chooseAction")!;
      const side = decision.side;
      const pub = menu.public;
      const state: TestState = {
        ...menu,
        public: {
          ...pub,
          escalation: 5,
          playsMade: 2 * pub.playsPerTurn,
          triggers: [
            ...pub.triggers,
            {
              source: "x5",
              hook: "turnEnd",
              do: [{ op: "spendPoints", side, amount: 1 }],
              expires: { kind: "turnEnd", turn: pub.turn },
              player: side,
            },
          ],
        },
      };
      const after = (value: AnswerValue) => applyTo(escalationRuleset, state, { decisionId: decision.id, side, value });
      const causes = (value: AnswerValue): boolean =>
        after(value).events.some((e) => e.kind === "escalationCrisis" && e.side === side);
      const legal = legalAnswers(escalationRuleset, state, side);
      const crises = legal.filter(causes);
      if (crises.length === 0 || crises.length === legal.length) return;
      // The case this test is about: a placement for the same side waits after each crisis, and none of its answers
      // ends the game (a crisis that leads to a won game is worth causing).
      const placementOnly = (value: AnswerValue): boolean => {
        const next = after(value).state;
        const placing = next.public.pending.find((d) => d.side === side);
        if (placing?.kind !== "placeInfluence") return false;
        return legalAnswers(escalationRuleset, next, side).every(
          (place) =>
            applyTo(escalationRuleset, next, { decisionId: placing.id, side, value: place }).state.public.status
              .kind === "active",
        );
      };
      if (!crises.every(placementOnly)) return;
      checked++;
      expect(causes(answerFor(state, side, i + 1))).toBe(false);
    });
    expect(checked).toBeGreaterThan(0);
  });
});
