// The cards as playerText.test.ts and its siblings read them (#917): every card and era event with the words a player
// reads for it, and the helpers more than one of those test files uses. Not a test file.
import type { Card } from "../era1.ts";
import { ERA_EVENTS } from "../eraEvents.ts";
import { FIRST_DECK_CARDS } from "../firstDeckRules.ts";

/** Each event as the checks read a card: its words are its player text, or its rules text without one. */
const EVENTS: readonly Card[] = ERA_EVENTS.map((event) => ({
  ...event,
  ops: 1,
  affiliation: "neutral" as const,
  text: { ...event.text, playerText: event.text.playerText ?? event.text.rules },
}));

export const DONE: readonly Card[] = [...FIRST_DECK_CARDS, ...EVENTS];

export const SIDE = { lio: "LIO", sae: "SAE" } as const;

/** Every object inside `value` (a card's effect as plain JSON), at any depth, triggers and branches included. */
export const objectsIn = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(objectsIn);
  if (value === null || typeof value !== "object") return [];
  const object = value as Record<string, unknown>;
  return [object, ...Object.values(object).flatMap(objectsIn)];
};

export const stepsOf = (card: Card, op: string) => objectsIn(card.effect).filter((step) => step.op === op);

/**
 * Words in one card's approved player text (#1106) that stand for the form the checks below read: each is read as that
 * form, on that card only, and the card must still say it.
 */
export const READ_AS: Readonly<Record<string, readonly (readonly [said: string, read: string])[]>> = {
  "e2-sae-001": [
    ["LIO: trust the informant?", "LIO chooses whether to trust the informant."],
    ["3 points to use (2 when LIO plays this)", "3 points to use on one action (2 when LIO plays this)"],
  ],
  "e2-sae-003": [
    [
      "4 points (3 when LIO plays this) for placing influence",
      "4 points for placing influence (3 when LIO plays this)",
    ],
  ],
  "e2-lio-015": [
    [", then gets 3 points", " and gets 3 points"],
    ["3 points to place in the same way", "3 points for placing influence in the same way"],
  ],
  "e2-neu-009": [["A side that didn't gets", "the side that did not gets"]],
  "e3-sae-004": [["LIO may send weapons.", "LIO chooses whether to send weapons."]],
  // Iran Nuclear Deal's last words leave "influence" out: the answer before them has just said it in full.
  "e3-lio-018": [["LIO gets 1 point for placing.", "LIO gets 1 point for placing influence."]],
  // AI Compute Race asks each side its own question (#1106), so its approved words name both.
  "e3-neu-007": [
    [
      "Both secretly choose: LIO whether to publish its models, SAE whether to copy.",
      "Both sides secretly choose whether to publish models or copy them.",
    ],
  ],
  // The owner's words of 25 Dec 2026: with "Either way" in front, the full form goes past 280 characters.
  "e3-neu-005": [["1 point for placing at the turn's end", "1 point for placing influence at the turn's end"]],
  // Open-Weight Model Leak says each amount once after the first "1 point to use" (#1106).
  "ef-neu-001": [
    ["then the playing side gets 3.", "then the playing side gets 3 points to use on one action."],
    ["it gets 2 points to use.", "it gets 2 points to use on one action."],
    [
      "the rival gets 1 point, then the playing side gets 2.",
      "the rival gets 1 point to use, then the playing side gets 2 points to use on one action.",
    ],
  ],
};

export const text = (card: Card): string =>
  (READ_AS[card.id] ?? []).reduce((words, [said, read]) => words.replace(said, read), card.text.playerText ?? "");

/**
 * An Ops swing in the plainer words the owner approved on 24 Dec 2026 (deck-plan.md): "1 extra point each time it spends
 * points this turn", "1 point fewer each time ...", "2 points fewer each time instead", and the short forms of long
 * cards: "1 fewer each time it spends this turn", "the same 1 point fewer". Never a spend.
 */
export const SWING =
  /\b(\d+) (extra points?|points? fewer|fewer) each time (?:it spends (?:points )?this turn|instead)|\bthe same (\d+) (point fewer)/g;

export const withoutSwings = (card: Card): string => text(card).replace(SWING, "");
