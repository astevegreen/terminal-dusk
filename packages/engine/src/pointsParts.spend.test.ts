// #914: the points a card shows from the player's own view (pointsParts over viewFor's public part) are what the
// engine then spends when the card is played for its points, with a modifier or Unified command in force.
import { describe, expect, it } from "vitest";
import { createGame, viewFor } from "./index.ts";
import type { GameEvent, GameState, Ruleset, Side, Step } from "./index.ts";
import { pointsParts } from "./pointsParts.ts";
import {
  accepted,
  applied,
  makeSetup,
  openWith,
  playAnswer,
  playAnswers,
  ruleset,
  setupPlus,
  sideCard,
  startGame,
  withCards,
} from "./test/game.ts";

const spent = (events: readonly GameEvent[]): number[] =>
  events.flatMap((e) => (e.kind === "pointsSpent" ? [e.amount] : []));
const opsOf = (rs: Ruleset, card: string): number => rs.cards.find((c) => c.id === card)!.ops;

/** What `side` sees `card` would give now, from its own view, and what playing it for its points then spends. */
function shownAndSpent(s: GameState, side: Side, card: string, rs: Ruleset): { shown: number; spent: number[] } {
  const shown = pointsParts(viewFor(s, side).public, opsOf(rs, card), side).total;
  return { shown, spent: spent(applied(s, playAnswer(s, side, card, "points"), rs).events) };
}

describe("the points shown are the points spent", () => {
  it("with Unified command ready: 2, +1 Unified command shows 3 and spends 3", () => {
    const base = makeSetup(2, 3);
    const r = createGame(
      ruleset,
      {
        ...base,
        abilities: { lio: { id: "resilientInstitutions", perTurn: 1 }, sae: { id: "unifiedCommand", bonus: 1 } },
      },
      "seed-1",
    );
    if (!r.ok) throw new Error(r.error.message);
    let s = playAnswers(r.value.state, 2, ruleset);
    s = accepted(s, playAnswer(s, "lio", "l2", "points"));
    s = accepted(s, playAnswer(s, "sae", "s2", "event"));
    s = accepted(s, playAnswer(s, "lio", "l3", "points"));
    const parts = pointsParts(viewFor(s, "sae").public, opsOf(ruleset, "s3"), "sae");
    expect(parts.parts).toEqual([{ kind: "unifiedCommand", add: 1 }]);
    const { shown, spent: paid } = shownAndSpent(s, "sae", "s3", ruleset);
    expect(paid).toEqual([shown]);
    expect(shown).toBe(opsOf(ruleset, "s3") + 1);
  });

  it("with a rival's modifier in force: 3, -1 from LIO's card shows 2 and spends 2", () => {
    const minusOne: Step = {
      op: "modifier",
      mod: { hook: "opsValue", side: "sae", add: -1 },
      duration: { kind: "turnEnd" },
    };
    const rs = withCards(sideCard("l2", 1, [minusOne]), sideCard("s2", 3));
    let s = openWith(startGame(2, 2, rs, setupPlus({}, 2, 2)), "l1", "s1", rs).state;
    s = applied(s, playAnswer(s, "lio", "l2", "event"), rs).state;
    expect(pointsParts(viewFor(s, "sae").public, 3, "sae").parts).toEqual([{ kind: "modifier", card: "l2", add: -1 }]);
    const { shown, spent: paid } = shownAndSpent(s, "sae", "s2", rs);
    expect(shown).toBe(2);
    expect(paid).toEqual([2]);
  });
});
