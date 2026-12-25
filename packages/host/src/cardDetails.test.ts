// What a card's face says about it besides its text (#1106): its era, history note and badges. The badges are checked
// against every card's own rules text, so no list of cards is kept by hand: a rewritten card gets the right ones.
import { FIRST_DECK_CARDS } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { cardDetailsOf, firstDeckCardDetails } from "./cardDetails.ts";
import { firstDeckShownEra } from "./homeData.ts";

const card = (effect: unknown[], flags?: { removeAfterEvent: true }) => ({
  era: "era-1" as const,
  effect,
  text: { history: "It happened." },
  ...(flags === undefined ? {} : { flags }),
});
const badges = (effect: unknown[], flags?: { removeAfterEvent: true }) => cardDetailsOf(card(effect, flags)).badges;

describe("a card's details for its face", () => {
  it("give its era by name and its history note", () => {
    expect(cardDetailsOf(card([]))).toEqual({ era: "The Thaw (Era 1)", history: "It happened.", badges: [] });
    expect(cardDetailsOf({ ...card([]), era: "future" }).era).toBe("Future cards");
  });

  it("give an older future card, which enters on turn 10, as a future card (#1106)", () => {
    expect(cardDetailsOf({ ...card([]), era: "future-early" }).era).toBe("Future cards");
    expect(firstDeckShownEra("future-early")).toBe("future");
    expect(["era-1", "era-3", "future"].map(firstDeckShownEra)).toEqual(["era-1", "era-3", "future"]);
  });

  it("badge a once-only card", () => {
    expect(badges([], { removeAfterEvent: true })).toEqual(["Once only"]);
  });

  it("badge Escalation up, down or both, wherever in the effect the step sits", () => {
    expect(badges([{ op: "escalate", by: 1 }])).toEqual(["Escalation up"]);
    expect(badges([{ op: "if", cond: {}, then: [{ op: "escalate", by: -1 }] }])).toEqual(["Escalation down"]);
    expect(
      badges([
        { op: "choose", yes: [{ op: "escalate", by: -1 }] },
        { op: "escalate", by: 2 },
      ]),
    ).toEqual(["Escalation up", "Escalation down"]);
  });

  it("badge a lasting marker, not a one-turn one", () => {
    expect(badges([{ op: "marker", label: "a", lasting: true }])).toEqual(["Lasting"]);
    expect(badges([{ op: "marker", label: "a" }])).toEqual([]);
  });

  it("agree with every card's own rules text", () => {
    for (const { id, text } of FIRST_DECK_CARDS) {
      const rules = text.rules.toLowerCase();
      const got = firstDeckCardDetails(id)!;
      expect(got.history, id).toBe(text.history);
      expect(got.badges.includes("Once only"), id).toBe(rules.includes("remove it from the game afterwards"));
      expect(got.badges.includes("Escalation up"), id).toBe(rules.includes("raise escalation"));
      expect(got.badges.includes("Escalation down"), id).toBe(rules.includes("lower escalation"));
      expect(got.badges.includes("Lasting"), id).toBe(rules.includes("lasting:"));
    }
  });

  it("are undefined for an unknown card", () => {
    expect(firstDeckCardDetails("no-such-card")).toBeUndefined();
  });
});
