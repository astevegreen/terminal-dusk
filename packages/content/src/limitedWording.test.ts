// #1106, plan step 3b: a card whose points have a limit says it, whole, in its rules text and its player text, in one
// form (spendWords.ts). Every card of the game is checked; no real card has a limit yet, so test cards prove the check.
import { describe, expect, it } from "vitest";
import type { Step } from "@terminal-dusk/engine";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { limitWords, spendsIn, spendWords } from "./test/spendWords.ts";

type Texts = { id: string; effect: unknown; text: { rules: string; playerText?: string | undefined } };

/** The limited spends whose words are missing from a text of `card`: a limit left out, cut short or changed. */
function unsaid(card: Texts): string[] {
  const limited = spendsIn(card.effect).filter(({ step }) => limitWords(step) !== "");
  // A limit's last word is followed by the end of its clause, so "in Europe" is not said by "in Europe or Asia".
  const says = (text: string, words: string): boolean =>
    text
      .split(words)
      .slice(1)
      .some((after) => /^(?:[.;)]|, (?:then|and)\b|$)/.test(after));
  return limited.flatMap((spend) => {
    const words = spendWords(spend);
    return [
      ...(says(card.text.rules, words.rules) ? [] : [words.rules]),
      ...(says(card.text.playerText ?? "", words.player) ? [] : [words.player]),
    ];
  });
}

const LIMITED =
  /\bpoints?(?: to use| for placing influence| placing influence| on one action| on actions)+ in\b|at most 1 in each country|at no extra cost/;

const spend = (fields: object): Step => ({ op: "spendPoints", side: "lio", amount: 2, ...fields }) as Step;
const card = (effect: Step[], rules: string, playerText: string): Texts => ({
  id: "t",
  effect,
  text: { rules, playerText },
});

describe("the words of a spend's limits", () => {
  it("every card of the game says each limit its points have, and a card without one says none", () => {
    for (const c of FIRST_DECK_CARDS) {
      expect(unsaid(c), c.id).toEqual([]);
      const limited = spendsIn(c.effect).some(({ step }) => limitWords(step) !== "");
      expect(LIMITED.test(c.text.rules), c.id).toBe(limited);
      expect(LIMITED.test(c.text.playerText ?? ""), c.id).toBe(limited);
    }
  });

  it.each<[string, Step, string, string]>([
    [
      "a region",
      spend({ in: { regions: ["americas"] } }),
      "LIO spends 2 points on one action in the Americas.",
      "LIO gets 2 points to use on one action in the Americas.",
    ],
    [
      "countries",
      spend({ side: "sae", amount: 1, in: { countries: ["poland", "ukraine", "georgia"] } }),
      "SAE spends 1 point on actions in Poland, Ukraine or Georgia.",
      "SAE gets 1 point to use in Poland, Ukraine or Georgia.",
    ],
    [
      "placing only",
      spend({ in: { regions: ["europe", "sub-saharan-africa"] }, placeOnly: true }),
      "LIO spends 2 points placing influence in Europe or Sub-Saharan Africa.",
      "LIO gets 2 points for placing influence in Europe or Sub-Saharan Africa.",
    ],
    [
      "once per country",
      spend({ amount: 3, in: { regions: ["europe"] }, placeOnly: true, oncePerCountry: true }),
      "LIO spends 3 points placing influence in Europe, at most 1 in each country.",
      "LIO gets 3 points for placing influence in Europe, at most 1 in each country.",
    ],
    [
      "a flat cost",
      spend({ in: { countries: ["poland"] }, placeOnly: true, flatCost: true }),
      "LIO spends 2 points placing influence in Poland, at no extra cost where SAE is in control.",
      "LIO gets 2 points for placing influence in Poland, at no extra cost where SAE is in control.",
    ],
  ])("%s reads as the templates in deck-plan.md say", (_, step, rules, playerText) => {
    expect(unsaid(card([step], rules, playerText))).toEqual([]);
    expect(LIMITED.test(rules) && LIMITED.test(playerText)).toBe(true);
  });

  it("fails a text that leaves the limit out, names another place, or names one place too many", () => {
    const step = spend({ in: { countries: ["poland"] } });
    const said = (where: string) =>
      card([step], `LIO spends 2 points on one action${where}.`, `LIO gets 2 points to use on one action${where}.`);
    expect(unsaid(said(" in Poland"))).toEqual([]);
    for (const wrong of ["", " in Ukraine", " in Poland or Ukraine"]) expect(unsaid(said(wrong))).toHaveLength(2);
  });

  it("finds a limited spend at the end of the turn, whose points only place influence", () => {
    const step = spend({ amount: 1, in: { regions: ["europe"] } });
    const late: Step = { op: "trigger", hook: "turnEnd", do: [step], duration: { kind: "turnEnd" } };
    const rules = "At the end of this turn, LIO spends 1 point placing influence in Europe.";
    const playerText = "At the end of the turn, LIO gets 1 point for placing influence in Europe.";
    expect(unsaid(card([late], rules, playerText))).toEqual([]);
    expect(unsaid(card([step], rules, playerText))).toHaveLength(2);
  });
});
