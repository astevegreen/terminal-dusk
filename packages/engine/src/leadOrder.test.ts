// Equal lead cards (#1256; docs/design/core-loop.md, "A turn", point 4): the side behind on the score track resolves
// first, and with the track level LIO goes first on odd turns, SAE on even ones.
import { describe, expect, it } from "vitest";
import { leadTieFirst } from "./index.ts";
import type { CardId, GameState, Side } from "./index.ts";
import { marker, markers, openWith, sideCard as card, setupPlus, startGame, withCards } from "./test/game.ts";

/** A game at its lead cards on `turn`, with the score track at `score` (negative towards LIO), or without a track. */
function at(turn: number, score: number | undefined, rs = tied): GameState {
  const s = startGame(2, 1, rs);
  return { ...s, public: { ...s.public, turn, ...(score === undefined ? {} : { score }) } };
}
const tied = withCards(card("l1", 2, [marker("l1")]), card("s1", 2, [marker("s1")]));

const cases: [string, number, number | undefined, Side][] = [
  ["SAE ahead, odd turn: LIO, which is behind", 1, 3, "lio"],
  ["SAE ahead, even turn: LIO still", 2, 1, "lio"],
  ["LIO ahead, odd turn: SAE, which is behind", 1, -1, "sae"],
  ["LIO ahead, even turn: SAE still", 2, -4, "sae"],
  ["level, odd turn: LIO", 1, 0, "lio"],
  ["level, even turn: SAE", 2, 0, "sae"],
  ["no score track, odd turn: LIO", 3, undefined, "lio"],
  ["no score track, even turn: SAE", 4, undefined, "sae"],
];

describe("equal lead cards: which side's resolves first (#1256)", () => {
  it.each(cases)("%s", (_case, turn, score, first) => {
    const state = at(turn, score);
    expect(leadTieFirst(state.public)).toBe(first);
    const order: CardId[] = first === "lio" ? ["l1", "s1"] : ["s1", "l1"];
    expect(markers(openWith(state, "l1", "s1", tied).events)).toEqual(order);
  });

  it("goes by who picked the card, not whose card it is: SAE behind, LIO leading with an SAE card", () => {
    const rs = withCards(card("s9", 2, [marker("s9")]), card("s1", 2, [marker("s1")]));
    const s = startGame(2, 1, rs, setupPlus({ lio: ["s9"] }));
    const behind = { ...s, public: { ...s.public, score: -2 } };
    expect(markers(openWith(behind, "s9", "s1", rs).events)).toEqual(["s1", "s9"]);
  });

  it("never decides unequal cards: more points go first, even for the side ahead", () => {
    const rs = withCards(card("l1", 3, [marker("l1")]), card("s1", 2, [marker("s1")]));
    expect(markers(openWith(at(2, -5, rs), "l1", "s1", rs).events)).toEqual(["l1", "s1"]);
  });
});
