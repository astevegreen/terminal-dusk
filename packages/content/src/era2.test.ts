import { describe, expect, it } from "vitest";
import { ERA_1_CARDS } from "./era1.ts";
import { ERA_2_CARDS } from "./era2Files.ts";
import { FIRST_DECK_RULESET } from "./firstDeckRules.ts";
import { FIRST_DECK_SCENARIO } from "./firstDeckScenario.ts";
import { byText, eraDeckChecks, opsSpread, startEraOneGame } from "./test/eraChecks.ts";

describe("the Era 2 deck", () => {
  eraDeckChecks(ERA_2_CARDS, "era-2", [11, 11, 7]);
  it("follows the Ops spread of the plan less the removed cards, plus Fall of the Taliban, Russia-Georgia War, China Goes to Africa and Colour Revolutions, with Munich Speech at Ops 2: Ops 1/2/3/4 LIO 2/6/2/1, SAE 2/6/2/1, neutral 2/4/1/0", () => {
    expect(opsSpread(ERA_2_CARDS)).toEqual([
      [2, 6, 2, 1],
      [2, 6, 2, 1],
      [2, 4, 1, 0],
    ]);
  });
  it("shares no card id with Era 1, and the first-deck ruleset holds both eras", () => {
    const ids = new Set([...ERA_1_CARDS, ...ERA_2_CARDS].map((c) => c.id));
    expect(ids.size).toBe(58);
    const inRuleset = new Set(FIRST_DECK_RULESET.cards.map((c) => c.id));
    for (const id of ids) expect(inRuleset.has(id)).toBe(true);
  });
});

describe("Era 2 in the base game", () => {
  const entry = FIRST_DECK_SCENARIO.eras?.find((e) => e.era === "era-2");
  it("enters on turn 4 with every Era 2 card, listed once (owner, 21 Nov 2026)", () => {
    expect(FIRST_DECK_SCENARIO.eras?.filter((e) => e.era === "era-2")).toHaveLength(1);
    expect(entry?.era).toBe("era-2");
    expect(entry?.turn).toBe(4);
    expect([...(entry?.cards ?? [])].sort(byText)).toEqual(ERA_2_CARDS.map((c) => c.id).sort(byText));
  });
  it("is accepted by createGame, and its cards wait in the secret compartment, not in a hand or the draw pile", () => {
    const made = startEraOneGame();
    expect(made.ok).toBe(true);
    if (made.ok) {
      expect(made.value.state.secret.eras).toHaveLength(2); // Era 2 and Era 3 (era3.test.ts); the future cards are in no era of the base game (future.test.ts)
      // The draw pile holds only the Era 1 cards left after the turn 1 refill dealt both hands.
      expect(made.value.state.secret.deck.every((id) => id.startsWith("e1-"))).toBe(true);
    }
  });
});
