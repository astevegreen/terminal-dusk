// Medium's yes or no inside two real cards, weighed by what follows it (eventLook.ts, #1106). Looked at only as far as
// the answer itself, yes changes nothing yet, so Medium used to refuse both: the wrong answer on these boards.
// Neither overhauled card (#1106) has that shape any more, so both are kept here as they were.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { mediumAnswer } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame, pastOpening } from "./test/mapGames.ts";
import { firstWaiting } from "./test/playEasy.ts";
import { applyTo } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/** PEPFAR before the overhaul: LIO's point, then SAE may match it, with 1 point fewer on each later spend this turn. */
const OLD_PEPFAR: (typeof FIRST_DECK_RULESET.cards)[number]["effect"] = [
  { op: "spendPoints", side: "lio", amount: 1 },
  { op: "choose", who: "sae", decision: { kind: "yesNo" }, bind: "v" },
  {
    op: "if",
    cond: { op: "yes", var: "v" },
    then: [
      { op: "spendPoints", side: "sae", amount: 1 },
      { op: "modifier", mod: { hook: "opsValue", side: "sae", add: -1, min: 1 }, duration: { kind: "turnEnd" } },
    ],
    else: [{ op: "spendPoints", side: "lio", amount: 1 }],
  },
];
/** The Eurozone Crisis before the overhaul: LIO may pay with 1 point, then 1 fewer each time; else SAE gets 2. */
const OLD_EUROZONE: (typeof FIRST_DECK_RULESET.cards)[number]["effect"] = [
  { op: "choose", who: "lio", decision: { kind: "yesNo" }, bind: "v" },
  {
    op: "if",
    cond: { op: "yes", var: "v" },
    then: [
      { op: "spendPoints", side: "lio", amount: 1 },
      { op: "modifier", mod: { hook: "opsValue", side: "lio", add: -1, min: 1 }, duration: { kind: "turnEnd" } },
    ],
    else: [{ op: "spendPoints", side: "sae", amount: 2 }],
  },
];
const OLD: Partial<Record<CardId, typeof OLD_PEPFAR>> = { "e2-lio-010": OLD_PEPFAR, "e3-sae-013": OLD_EUROZONE };
const rules = {
  ...FIRST_DECK_RULESET,
  cards: FIRST_DECK_RULESET.cards.map((c) => ({ ...c, effect: OLD[c.id] ?? c.effect })),
};
const SEEDS = [1, 2, 3, 4, 5, 6];

/** Six-region game `seed` with `player` just having played its own `card` for its event, and `asked` to say yes or no. */
function askedBy(card: CardId, player: Side, asked: Side, seed: number): TestState {
  const start = pastOpening(rules, newSixRegionMapGame(seed));
  const found = firstWaiting(rules, start, MEDIUM_WEIGHTS, seededRandom(seed), "playCardAs", player);
  const without = (ids: readonly CardId[]) => ids.filter((id) => id !== card);
  const hands = { lio: without(found.private.lio.hand), sae: without(found.private.sae.hand) };
  hands[player] = [card, ...hands[player].slice(1)];
  let state: TestState = {
    ...found,
    public: { ...found.public, escalation: 2, modifiers: [], triggers: [], discard: without(found.public.discard) },
    private: {
      lio: { ...found.private.lio, hand: hands.lio },
      sae: { ...found.private.sae, hand: hands.sae },
    },
    secret: { ...found.secret, deck: without(found.secret.deck) },
  };
  let value: AnswerValue = { kind: "playCardAs", card, as: "event" };
  for (let n = 0; n < 10; n++) {
    const decision = state.public.pending[0]!;
    if (decision.kind === "yesNo") {
      expect(decision.side).toBe(asked);
      return state;
    }
    if (n > 0) value = mediumAnswer(rules, viewFor(state, decision.side), decision.side, MEDIUM_WEIGHTS, () => 0.5)!;
    state = applyTo(rules, state, { decisionId: decision.id, side: decision.side, value }).state;
  }
  throw new Error(`${card} never asked ${asked}`);
}
const answers = (card: CardId, player: Side, asked: Side) =>
  SEEDS.map((seed) => {
    const view = viewFor(askedBy(card, player, asked, seed), asked);
    return mediumAnswer(rules, view, asked, MEDIUM_WEIGHTS, seededRandom(seed));
  });
const YES = SEEDS.map(() => ({ kind: "yesNo", yes: true }));

describe("Medium's yes or no inside a real card", () => {
  it("SAE matches the old PEPFAR with its own aid: a point now, though each later spend this turn is then a point fewer", () => {
    expect(answers("e2-lio-010", "lio", "sae")).toEqual(YES);
  });

  it("LIO bails out Greece in the Eurozone Crisis: a point now, rather than 2 points for SAE", () => {
    expect(answers("e3-sae-013", "sae", "lio")).toEqual(YES);
  });
});
