import { FIRST_DECK_CARDS } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { firstDeckCardAnswers, firstDeckCardQuestion } from "./firstDeck.ts";

/** True when `value` holds a yes/no `choose` step anywhere, however deeply it is nested (if, forEach, trigger). */
function asksYesNo(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(asksYesNo);
  if (typeof value !== "object" || value === null) return false;
  const step = value as { op?: unknown; decision?: { kind?: unknown } };
  if (step.op === "choose" && step.decision?.kind === "yesNo") return true;
  return Object.values(value).some(asksYesNo);
}

const yesNoCards = FIRST_DECK_CARDS.filter((card) => asksYesNo(card.effect));

describe("firstDeckCardQuestion", () => {
  it("returns the question after 'chooses: ' up to and including the first question mark", () => {
    expect(firstDeckCardQuestion("e1-lio-002")).toBe("Honour the assurances?");
  });
  it("returns undefined for an unknown card", () => {
    expect(firstDeckCardQuestion("no-such-card")).toBeUndefined();
  });
  it("returns undefined for a card whose rules text asks nothing", () => {
    const silent = FIRST_DECK_CARDS.find((card) => !card.text.rules.includes("chooses: "));
    expect(silent).toBeDefined();
    expect(firstDeckCardQuestion(silent!.id)).toBeUndefined();
  });
  it("gives every first-deck yes/no card a question ending in '?', from rules text holding 'chooses: ' once", () => {
    expect(yesNoCards.length).toBeGreaterThan(0);
    for (const card of yesNoCards) {
      expect(firstDeckCardQuestion(card.id), card.id).toMatch(/^\S.*\?$/);
      expect(card.text.rules.split("chooses: ").length - 1, card.id).toBe(1);
    }
  });
});

/** The question as it was cut before a card could ask each side its own (#1106): after "chooses: ", to the first "?". */
function oneQuestion(rules: string): string | undefined {
  const start = rules.indexOf("chooses: ");
  if (start < 0) return undefined;
  return rules.slice(start + "chooses: ".length, rules.indexOf("?", start) + 1);
}

/** The one shipped card that asks each side its own question: each side's, and both for a reader on no side. */
const OWN_QUESTIONS: Readonly<Record<string, Readonly<Record<"lio" | "sae" | "none", string>>>> = {
  "e3-neu-007": { lio: "Publish the models?", sae: "Copy them?", none: "LIO: Publish the models? SAE: Copy them?" },
};

describe("every shipped card, of which only AI Compute Race asks each side its own question (#1106)", () => {
  it.each(["lio", "sae", undefined] as const)("reads to %s as its rules text says", (side) => {
    for (const card of FIRST_DECK_CARDS) {
      const asked = OWN_QUESTIONS[card.id]?.[side ?? "none"] ?? oneQuestion(card.text.rules);
      expect(firstDeckCardQuestion(card.id, side), card.id).toBe(asked);
      const own = side === undefined ? undefined : (card.text.sideAnswers?.[side] ?? card.text.answers);
      if (side !== undefined) expect(firstDeckCardAnswers(card.id, side), card.id).toEqual(own);
    }
  });
});
