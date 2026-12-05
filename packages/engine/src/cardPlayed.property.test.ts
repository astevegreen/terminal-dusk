// Property test (#890): in random games with own, rival and neutral plays, every accepted play (a playCardAs answer)
// tells exactly one cardPlayed, naming the side, the card and the use answered, and no other answer tells one.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { legalAnswers } from "./index.ts";
import { applied, asks, setupPlus, sideCard, startGame, withCards } from "./test/game.ts";

const rs = withCards(
  sideCard("l2", 2, asks("lio", "l2")),
  sideCard("s2", 3, asks("sae", "s2")),
  sideCard("s9", 4, asks("sae", "s9")),
  sideCard("n1", 2, asks("lio", "n1")),
);
const setup = setupPlus({ lio: ["s9"], sae: ["l9"] }, 2, 2);

describe("cardPlayed: one for every play, none for anything else", () => {
  it("each accepted playCardAs answer tells one cardPlayed with its side, card and use; other answers tell none", () => {
    fc.assert(
      fc.property(fc.array(fc.nat(), { minLength: 1, maxLength: 80 }), (picks) => {
        let s = startGame(2, 2, rs, setup);
        for (const pick of picks) {
          if (s.public.status.kind === "over") break;
          const d = s.public.pending[pick % s.public.pending.length]!;
          const legal = legalAnswers(rs, s, d.side);
          const value = legal[pick % legal.length]!;
          const result = applied(s, { decisionId: d.id, side: d.side, value }, rs);
          const told = result.events.filter((e) => e.kind === "cardPlayed");
          const expected =
            value.kind === "playCardAs"
              ? [{ kind: "cardPlayed", visibility: "public", side: d.side, card: value.card, as: value.as }]
              : [];
          expect(told).toEqual(expected);
          s = result.state;
        }
      }),
    );
  });
});
