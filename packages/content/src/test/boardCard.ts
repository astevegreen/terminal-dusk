// Test helper for a card that changes named countries: plays its file on the six-region map, so the card need not be in
// the deck yet, and stops where a side is asked to spend the card's points, to see what the card's limit refuses.
import { apply, legalAnswers } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../era1.ts";
import { storyLines } from "./describeCard.ts";
import { playCardDef, startCardGameDef } from "./playCard.ts";
import type { PlayOptions } from "./playCard.ts";

export type BoardCase = PlayOptions & { it: string; story: string };

const defOf = (file: unknown): CardDef => cardDef(cardSchema.parse(file));

/** describeCard for a card file on the six-region map: a case with no `board` starts with no influence anywhere. */
export function describeBoardCard(file: { id: string; text: { name: string } }, cases: readonly BoardCase[]): void {
  const def = defOf(file);
  describe(`${file.id} ${file.text.name} on the six-region map`, () => {
    for (const { it: title, story, ...options } of cases) {
      it(title, () => {
        expect(playCardDef(def, { board: [], ...options })).toEqual(storyLines(story));
      });
    }
  });
}

/** A copy of card file `file` with every `key` in it left out: the card as it would be without that limit. */
export const without = (file: unknown, key: "in" | "placeOnly"): unknown =>
  JSON.parse(JSON.stringify(file, (k, value: unknown) => (k === key ? undefined : value)));

/**
 * Plays card file `file` for its event up to the first points `side` is asked to spend from it, on `board`: what the
 * side may answer, and whether the engine takes an answer.
 */
export function atCardPoints(file: unknown, side: Side, options: PlayOptions) {
  const def = defOf(file);
  const game = startCardGameDef(def, options);
  const { ruleset, owner } = game;
  let { state } = game;
  for (let guard = 0; guard < 30; guard++) {
    const d = state.public.pending[0]!;
    const asked = d.kind === "placeInfluence" || d.kind === "chooseAction";
    // The card's points are asked for while a program of its own waits on the stack.
    const fromCard = state.public.stack.some((frame) => frame.kind === "program" && frame.source === def.id);
    if (asked && d.side === side && fromCard) {
      const at = state;
      return {
        answers: legalAnswers(ruleset, at, side),
        takes: (value: AnswerValue) => apply(ruleset, at, { decisionId: d.id, side, value }).ok,
      };
    }
    const spare = state.private[d.side].hand.find((card) => card.startsWith("fill-"))!;
    let value: AnswerValue;
    if (d.kind === "chooseCard") value = { kind: "chooseCard", card: spare };
    else if (d.kind === "yesNo") value = { kind: "yesNo", yes: options.yes![d.side]! };
    else if (d.kind !== "playCardAs") value = legalAnswers(ruleset, state, d.side)[0]!;
    else if (d.side === owner && state.private[owner].hand.includes(def.id)) {
      value = { kind: "playCardAs", card: def.id, as: "event" };
    } else value = { kind: "playCardAs", card: spare, as: "points" };
    const applied = apply(ruleset, state, { decisionId: d.id, side: d.side, value });
    if (!applied.ok) throw new Error(`answer rejected: ${applied.error.code}`);
    state = applied.value.state;
  }
  throw new Error(`${side} was never asked to spend the card's points`);
}
