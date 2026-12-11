// Easy and the odds of an intervention (#1090): an intervention whose best draw cannot make a positive total
// (draw + points - 2 x stability below 1) is skipped while anything else is legal, and a target Easy can beat is
// preferred to one it cannot.
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { ActionOptions, AnswerValue, CountryId } from "@terminal-dusk/engine";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { easyAnswer } from "./easy.ts";
import { interventionChance } from "./interventionOdds.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame, pastOpening } from "./test/mapGames.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";

const rules = FIRST_DECK_RULESET;
const SEEDS = 60;

/**
 * A six-region game past its opening, with SAE asked to spend `points` on `actions`, intervening in `targets`, and
 * LIO holding 2 influence in each target. Germany and Japan are stability 4, Mexico and Serbia stability 2.
 */
function menuGame(points: number, actions: ActionOptions["actions"], targets: CountryId[]): TestState {
  const state = JSON.parse(JSON.stringify(pastOpening(rules, newSixRegionMapGame(5)))) as TestState;
  const influence = (state.public.influence ?? []).filter((e) => !targets.includes(e.country));
  state.public.influence = [...influence, ...targets.map((country) => ({ country, lio: 2, sae: 0 }))];
  state.public.pending = [{ id: "d999", side: "sae", kind: "chooseAction", options: { points, actions, targets } }];
  return state;
}

/** Easy's answers for SAE in `state`, one per seed from 1 to SEEDS. */
function answers(state: TestState): AnswerValue[] {
  const view = viewFor(state, "sae");
  return Array.from({ length: SEEDS }, (_, i) => {
    const value = easyAnswer(rules, view, "sae", EASY_WEIGHTS, seededRandom(i + 1));
    expect(legalAnswers(rules, state, "sae")).toContainEqual(value);
    return value!;
  });
}

const intervenesIn = (value: AnswerValue): CountryId | null =>
  value.kind === "chooseAction" && value.action === "intervene" ? value.country : null;

describe("the odds of an intervention (#1090)", () => {
  it("are the share of the side's Contingency numbers left that make draw + points - 2 x stability at least 1", () => {
    const state = menuGame(1, ["intervene"], ["germany", "mexico"]);
    const view = viewFor(state, "sae");
    const left = view.public.contingency!.sae.left;
    const share = (need: number): number => left.filter((n) => n >= need).length / left.length;
    // Mexico, stability 2, 1 point: a draw of 4 or more. Germany, stability 4: 8 or more, which no card has.
    expect(interventionChance(view, "sae", "mexico", 1)).toBe(share(4));
    expect(interventionChance(view, "sae", "germany", 1)).toBe(0);
    // Germany with 3 points: a draw of 6.
    expect(interventionChance(view, "sae", "germany", 3)).toBe(share(6));
  });
});

describe("Easy skips hopeless interventions (#1090)", () => {
  it("never intervenes where no draw can make a positive total while another answer is legal", () => {
    const picked = answers(menuGame(1, ["place", "intervene"], ["germany", "japan", "mexico"]));
    expect(picked.map(intervenesIn)).not.toContain("germany");
    expect(picked.map(intervenesIn)).not.toContain("japan");
  });

  it("chooses a winnable intervention over a hopeless one", () => {
    const picked = answers(menuGame(1, ["intervene"], ["germany", "mexico", "japan"]));
    expect(new Set(picked.map(intervenesIn))).toEqual(new Set(["mexico"]));
  });

  it("still answers when only hopeless interventions are legal", () => {
    const picked = answers(menuGame(1, ["intervene"], ["germany", "japan"]));
    expect(picked.every((value) => intervenesIn(value) !== null)).toBe(true);
  });

  it("never intervenes in a battleground when that would raise Escalation to 6, its own crisis; at 4 it may", () => {
    // With 3 points Mexico (an era 1 battleground, stability 2) needs a draw of 2, Italy (not one, stability 3) of 4.
    const at = (escalation: number): (CountryId | null)[] => {
      const state = menuGame(3, ["intervene"], ["mexico", "italy"]);
      state.public.escalation = escalation;
      return answers(state).map(intervenesIn);
    };
    expect(at(5)).not.toContain("mexico");
    expect(at(5)).toContain("italy");
    expect(at(4)).toContain("mexico");
  });

  it("prefers the target it is likelier to beat", () => {
    // With 3 points Germany (stability 4) needs a draw of 6 and Mexico (stability 2) a draw of 2 or more.
    const picked = answers(menuGame(3, ["place", "intervene"], ["germany", "mexico"])).map(intervenesIn);
    const mexico = picked.filter((c) => c === "mexico").length;
    const germany = picked.filter((c) => c === "germany").length;
    expect(mexico).toBeGreaterThan(germany);
  });
});
