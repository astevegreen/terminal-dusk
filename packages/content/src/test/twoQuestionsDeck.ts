// The frozen first deck with one made-up card that asks each side its own question (#1106, P1), in the form of the
// approved AI Compute Race (docs/design/cards/overhaul-era-3.md) before any shipped card has that form. It exports the
// names src/firstDeck.ts exports, so a test can put this module in that one's place, as with frozenDeck.ts. Never
// import src/firstDeck.ts here: the swap would loop. No shipped file imports this one.
import type { Ruleset, CardId } from "@terminal-dusk/engine";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../era1.ts";
import * as frozen from "./frozenDeck.ts";

export * from "./frozenDeck.ts";

const lio = { op: "yes", var: "v", side: "lio" };
const sae = { op: "yes", var: "v", side: "sae" };

export const TWO_QUESTIONS_CARD = cardSchema.parse({
  id: "test-two-questions",
  era: "era-1",
  ops: 2,
  affiliation: "neutral",
  effect: [
    { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "v" },
    { op: "if", cond: lio, then: [{ op: "spendPoints", side: "lio", amount: 2 }] },
    {
      op: "if",
      cond: sae,
      then: [
        {
          op: "if",
          cond: lio,
          then: [
            { op: "moveScore", towards: "sae", by: 1 },
            { op: "spendPoints", side: "sae", amount: 1 },
          ],
          else: [{ op: "moveScore", towards: "lio", by: 1 }],
        },
      ],
      else: [{ op: "spendPoints", side: "sae", amount: 1 }],
    },
  ],
  text: {
    name: "Test AI Race",
    rules:
      "Each side chooses: LIO: Publish the models? SAE: Copy them? If LIO says yes, LIO spends 2 points on one " +
      "action. If SAE says yes, (if LIO says yes, move the score track 1 step towards SAE, then SAE spends 1 point " +
      "on actions; otherwise, move the score track 1 step towards LIO); otherwise, SAE spends 1 point on actions.",
    sideAnswers: {
      lio: {
        yes: "{side} spends 2 points on one action. If {rival} copies, the score moves 1 towards {rival}.",
        no: "{side} keeps the models closed. If {rival} tries to copy, the score moves 1 towards {side}.",
      },
      sae: {
        yes: "If {rival} published, the score moves 1 towards {side} and {side} spends 1 point on actions.",
        no: "{side} spends 1 point on actions.",
      },
    },
    history: "A made-up card for tests.",
    art: "art/test-two-questions",
  },
});

export const FIRST_DECK_CARDS = [...frozen.FIRST_DECK_CARDS, TWO_QUESTIONS_CARD];
export const ERA_1_CARDS = [...frozen.ERA_1_CARDS, TWO_QUESTIONS_CARD];
export const FIRST_DECK_RULESET: Ruleset = { id: "first-deck", cards: FIRST_DECK_CARDS.map(cardDef) };
export const cardName = (id: CardId): string =>
  id === TWO_QUESTIONS_CARD.id ? TWO_QUESTIONS_CARD.text.name : frozen.cardName(id);
