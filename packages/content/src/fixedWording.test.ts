// #1106, plan step 3c: a card that adds or removes influence says it, side, amount and country, in its rules text and
// its player text, in one form (fixedWords.ts), and no text claims a change the effect lacks. Every card of the game is
// checked; no real card has such a step yet, so test cards prove the check. rulesInOrder.test.ts ties each change to
// its branch.
import type { Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { FIXED_CLAIMS, fixedIn, fixedPatterns } from "./test/fixedWords.ts";
import { wrongPhrases } from "./test/phrases.ts";

type Texts = { id: string; effect: unknown; text: { rules: string; playerText?: string | undefined } };

/** What is wrong with how `card` says its fixed steps: "rules: missing", "player: false" and so on (phrases.ts). */
function wrongFixed(card: Texts): string[] {
  const asksBoth = JSON.stringify(card.effect).includes('"who":"both"');
  const patterns = fixedIn(card.effect).map((step) => fixedPatterns(step, asksBoth));
  return (["rules", "player"] as const).flatMap((kind) => {
    const text = (kind === "rules" ? card.text.rules : card.text.playerText) ?? "";
    const needed = patterns.map((p) => p[kind]);
    return wrongPhrases(text, needed, FIXED_CLAIMS[kind]).map((wrong) => `${kind}: ${wrong}`);
  });
}

const add = (side: "lio" | "sae", country: string, amount: number): Step => ({
  op: "addInfluence",
  side,
  country,
  amount,
});
const remove = (side: "lio" | "sae", country: string, amount: number): Step => ({
  op: "removeInfluence",
  side,
  country,
  amount,
});
const card = (effect: Step[], rules: string, playerText: string): Texts => ({
  id: "t",
  effect,
  text: { rules, playerText },
});

describe("the words of a fixed change of influence", () => {
  it("every card of the game says each change its effect makes, and no other", () => {
    for (const c of FIRST_DECK_CARDS) expect(wrongFixed(c), c.id).toEqual([]);
  });

  it("reads as the templates in deck-plan.md say", () => {
    const steps = [add("lio", "poland", 2), remove("sae", "ukraine", 1)];
    const rules = "Add 2 LIO influence in Poland. Remove 1 SAE influence from Ukraine.";
    const player = "LIO gains 2 influence in Poland and SAE loses 1 influence in Ukraine.";
    expect(wrongFixed(card(steps, rules, player))).toEqual([]);
  });

  it("fails a text that leaves the change out, or gives another side, amount, country or direction", () => {
    const steps = [add("lio", "poland", 2)];
    const rules = "Add 2 LIO influence in Poland.";
    const player = "LIO gains 2 influence in Poland.";
    expect(wrongFixed(card(steps, "Nothing happens.", "Nothing happens."))).toEqual([
      "rules: missing",
      "player: missing",
    ]);
    const all = ["rules: missing", "rules: false", "player: missing", "player: false"];
    const swaps: [string, string][] = [
      ["LIO", "SAE"],
      ["2", "1"],
      ["Poland", "Ukraine"],
    ];
    for (const [from, to] of swaps) {
      expect(wrongFixed(card(steps, rules.replace(from, to), player.replace(from, to))), to).toEqual(all);
    }
    expect(wrongFixed(card(steps, "Remove 2 LIO influence from Poland.", "LIO loses 2 influence in Poland."))).toEqual(
      all,
    );
  });

  it("fails a text that claims a change the effect lacks, or says one twice", () => {
    const rules = "Add 1 LIO influence in Poland.";
    const player = "LIO gains 1 influence in Poland.";
    expect(wrongFixed(card([], rules, player))).toEqual(["rules: false", "player: false"]);
    const twice = card([add("lio", "poland", 1)], `${rules} ${rules}`, `${player} ${player}`);
    expect(wrongFixed(twice)).toEqual(["rules: false", "player: false"]);
  });

  it("takes a role for the side in the player text only on a card that asks both sides", () => {
    const step = remove("lio", "poland", 1);
    const both = { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "a" } as Step;
    const rules = "Remove 1 LIO influence from Poland.";
    const role = "The side that refused loses 1 influence in Poland.";
    expect(wrongFixed(card([both, step], rules, role))).toEqual([]);
    expect(wrongFixed(card([step], rules, role))).toContain("player: missing");
  });
});
