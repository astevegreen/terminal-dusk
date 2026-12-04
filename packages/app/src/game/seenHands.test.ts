import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { seenPile, seenWhen } from "./seenHandsSheet.tsx";
import { withSeenHands } from "./seenHands.ts";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const first = withMap(baseFrame());
const reveal = (cards: string[], visibility: "lio" | "sae" = "lio"): GameEvent => ({
  kind: "handRevealed",
  visibility,
  side: "sae",
  cards,
  publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: cards.length },
});
const at = (seq: number, events: GameEvent[], turn = 3): Frame => ({
  ...first,
  seq: first.seq + seq,
  events,
  view: { ...first.view, public: { ...first.view.public, turn } },
});

describe("the hands this player was shown (#886)", () => {
  it("keeps the cards a handRevealed event named for the viewer, with the era and the turn before it", () => {
    const before = at(1, [], 3);
    const seen = withSeenHands([], at(2, [reveal(["t7", "t8"])], 4), before, "era-1");
    expect(seen).toEqual([{ seq: first.seq + 2, side: "sae", cards: ["t7", "t8"], era: "era-1", turn: 3 }]);
  });

  it("takes the era from an eraStarted event that comes before the reveal in the same frame", () => {
    const era: GameEvent = { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 };
    const seen = withSeenHands([], at(1, [era, reveal(["t7"])]), first, "era-1");
    expect(seen[0]?.era).toBe("era-2");
  });

  it("knows no turn when frames were merged, and adds nothing for a frame it counted", () => {
    const seen = withSeenHands([], at(5, [reveal(["t7"])]), first, null);
    expect(seen[0]?.turn).toBeNull();
    expect(withSeenHands(seen, at(5, [reveal(["t7"])]), first, null)).toBe(seen);
  });

  it("ignores a reveal that was not shown to this viewer", () => {
    expect(withSeenHands([], at(1, [reveal(["t7"], "sae")]), first, null)).toEqual([]);
  });

  it("builds the sheet newest first, only up to the step on screen, and none when nothing was seen", () => {
    const label = (card: string): string => card;
    const none = (): undefined => undefined;
    const old = { seq: 2, side: "sae", cards: ["t7"], era: "era-1", turn: 2 } as const;
    const recent = { seq: 6, side: "sae", cards: ["t8", "t9"], era: "era-1", turn: 3 } as const;
    const pile = seenPile([old, recent], "lio", 6, label, none, () => "sae");
    expect(pile?.title).toBe("Cards you saw in SAE's hand");
    expect(pile?.parts?.map((part) => part.chips.map((chip) => chip.card))).toEqual([["t8", "t9"], ["t7"]]);
    expect(seenPile([old, recent], "lio", 3, label, none, () => "sae")?.chips.map((chip) => chip.card)).toEqual(["t7"]);
    expect(seenPile([old], "lio", 1, label, none, () => "sae")).toBeNull();
  });

  it("says when: the era and the turn, or the era alone", () => {
    expect(seenWhen({ era: "era-1", turn: 3 })).toMatch(/^Era 1, turn 3$/);
    expect(seenWhen({ era: "era-1", turn: null })).toMatch(/^Era 1$/);
  });
});
