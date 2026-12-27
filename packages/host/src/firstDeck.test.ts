import { SIDES, apply, legalAnswers } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import {
  ERA_1_SHORT_BUTTON,
  FIRST_DECK_NOTE,
  firstDeckCardArt,
  firstDeckCardName,
  firstDeckCardPlayerText,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckConfig,
  firstDeckEraEvents,
  firstDeckEraName,
  firstDeckEraTitle,
  firstDeckRuleset,
} from "./firstDeck.ts";
import { hostCreate } from "./index.ts";

const byText = (a: string, b: string): number => a.localeCompare(b);

/** The game state right after hostCreate starts the first deck with `seed`: the turn 1 refill has run. */
function started(seed: string) {
  const r = hostCreate(firstDeckRuleset, firstDeckConfig(), seed, 0);
  if (!r.ok) throw new Error(`hostCreate failed: ${r.error.code}`);
  return r.value.secret.state;
}

describe("the first deck as a game", () => {
  it("starts with empty hands and all 29 Era 1 cards, each once, in the draw pile", () => {
    const { hands, deck } = firstDeckConfig().setup;
    expect(hands).toEqual({ lio: [], sae: [] });
    expect(new Set(deck).size).toBe(29);
    // Only Era 1 starts in the draw pile; later eras wait in the scenario's eras and join it on their turns.
    expect([...deck].sort(byText)).toEqual(
      firstDeckRuleset.cards
        .map((c) => c.id)
        .filter((id) => id.startsWith("e1-"))
        .sort(byText),
    );
  });
  it("uses the scenario's hand size of 8", () => {
    expect(firstDeckConfig().setup.handSize).toBe(8);
  });
  it("deals each side 8 Era 1 cards on turn 1, leaving the other 13 in the draw pile", () => {
    const state = started("a");
    for (const side of SIDES) {
      expect(state.private[side].hand).toHaveLength(8);
      expect(state.private[side].hand.every((id) => id.startsWith("e1-"))).toBe(true);
    }
    expect(state.secret.deck).toHaveLength(13);
  });
  it("deals the same hands for the same seed and different hands for another", () => {
    const hands = (seed: string) => SIDES.map((side) => started(seed).private[side].hand);
    expect(hands("a")).toEqual(hands("a"));
    expect(hands("a")).not.toEqual(hands("b"));
  });
  /** The state once `turn`'s opening pick opens, each open decision before it given its first legal answer. */
  const atTurn = (seed: string, turn: number) => {
    let state = started(seed);
    while (state.public.turn < turn || state.private.lio.picks.length + state.private.sae.picks.length > 0) {
      const d = state.public.pending[0]!;
      const r = apply(firstDeckRuleset, state, {
        decisionId: d.id,
        side: d.side,
        value: legalAnswers(firstDeckRuleset, state, d.side)[0]!,
      });
      if (!r.ok) throw new Error(`answer refused: ${r.error.code}`);
      state = r.value.state;
    }
    return state;
  };
  it("refills both hands to 8 on turn 2 with Era 1 cards only, and on turn 4 from a draw pile that holds the Era 2 cards", () => {
    const second = atTurn("a", 2);
    for (const side of SIDES) expect(second.private[side].hand).toHaveLength(8);
    expect(
      [...second.secret.deck, ...SIDES.flatMap((side) => second.private[side].hand)].every((id) =>
        id.startsWith("e1-"),
      ),
    ).toBe(true);
    const fourth = atTurn("a", 4);
    for (const side of SIDES) expect(fourth.private[side].hand).toHaveLength(8);
    expect(fourth.secret.deck.some((id) => id.startsWith("e2-"))).toBe(true);
  });
  it("lets Era 2 enter on turn 4 with all 29 of its cards, none of them in the starting draw pile (owner, 21 Nov 2026)", () => {
    const { eras, deck } = firstDeckConfig().setup;
    const era2 = eras?.find((e) => e.era === "era-2");
    expect(era2).toMatchObject({ era: "era-2", turn: 4 });
    expect(era2?.cards).toHaveLength(29);
    expect(era2?.cards.every((id) => id.startsWith("e2-"))).toBe(true);
    for (const id of era2?.cards ?? []) expect(deck).not.toContain(id);
  });
  it("lets Era 3 enter on turn 6 with its 31 cards, and no future cards in the base game, none in the first pile", () => {
    const { eras, deck } = firstDeckConfig().setup;
    expect(eras?.map((e) => [e.era, e.turn, e.cards.length])).toEqual([
      ["era-2", 4, 29],
      ["era-3", 6, 31],
    ]);
    expect(eras?.find((e) => e.era === "era-3")?.cards.every((id) => id.startsWith("e3-"))).toBe(true);
    for (const id of (eras ?? []).flatMap((e) => e.cards)) expect(deck).not.toContain(id);
  });
  it("starts a match with the engine for many seeds", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      expect(hostCreate(firstDeckRuleset, firstDeckConfig(), seed, 0).ok).toBe(true);
    }
  });
  it("names its cards with real card names and labels the game as the 10-turn base game (owner, 21 Nov 2026)", () => {
    expect(firstDeckCardName("e1-lio-001")).not.toBe("e1-lio-001");
    expect(FIRST_DECK_NOTE).toMatch(/the base game: 10 turns/);
    expect(FIRST_DECK_NOTE).not.toMatch(/TEST|placeholder|future/);
  });
});

// The event that opens Era 2 (#1106) is no card, yet the screens name it and read its words as they do a card's.
describe("September 11 2001, the event that opens Era 2", () => {
  const text =
    "Era 2 starts. Escalation drops by 1, and each side adds 1 influence in Afghanistan. Then each side, the one behind on the score first (SAE if level), gets 3 points (4 if Embassy Bombings is lasting) for placing influence in Afghanistan, Pakistan, Iraq and Saudi Arabia only.";

  it("is named by its id, for the log, the recap and the headings", () => {
    expect(firstDeckCardName("e2-neu-002")).toBe("September 11 2001");
  });

  it("has its rules text and its art found by its id, and no question, answers or player text", () => {
    expect([firstDeckCardRules("e2-neu-002"), firstDeckCardArt("e2-neu-002")]).toEqual([text, "art/e2-neu-002"]);
    expect([firstDeckCardQuestion("e2-neu-002"), firstDeckCardPlayerText("e2-neu-002")]).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("is in the list of events the screens read, with its era, its words and its history", () => {
    expect(firstDeckEraEvents).toEqual([
      { id: "e2-neu-002", era: "era-2", name: "September 11 2001", text, history: expect.any(String) },
    ]);
    expect(firstDeckEraEvents[0]!.history).toMatch(/^On 11 September 2001 al-Qaeda hijackers/);
  });

  it("is the event each shipped ruleset runs, and no card of it", () => {
    expect(firstDeckRuleset.eraEvents?.map((event) => event.id)).toEqual(["e2-neu-002"]);
    expect(firstDeckRuleset.cards.map((card) => card.id)).not.toContain("e2-neu-002");
  });
});

describe("first-deck era names", () => {
  it("names an era the deck has by its name, number and years", () => {
    expect(firstDeckEraName("era-2")).toBe("The Shock (Era 2, 2001–2008)");
    expect(firstDeckEraName("future")).toBe("Future cards (2025–2027)");
  });
  it("titles an era without its years", () => {
    expect(firstDeckEraTitle("era-3")).toBe("The Fracture (Era 3)");
  });
  it("offers the short game by Era 1's title, not as the free one: every game is free (owner, 27 Dec 2026)", () => {
    expect(ERA_1_SHORT_BUTTON).toBe("Play a short game: The Thaw (Era 1)");
  });
  it("gives back an era id it has no name for, even one named like an object property", () => {
    for (const read of [firstDeckEraName, firstDeckEraTitle]) {
      expect(read("test")).toBe("test");
      expect(read("toString")).toBe("toString");
    }
  });
});
