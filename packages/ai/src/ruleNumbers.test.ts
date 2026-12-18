// The engine's rule numbers the AI shares (ruleNumbers.ts) agree with what the engine does: the tech race's AI step
// adds TECH_INTERVENE_BONUS to an intervention's result for the side that holds it, and a raise to ESCALATION_MAX is
// a crisis. Easy's odds (interventionOdds.ts) and Medium's safety (safety.ts) read these, not copies of their own.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { viewFor } from "@terminal-dusk/engine";
import type { Intervened, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { causesOwnCrisis } from "./interventionOdds.ts";
import { ESCALATION_MAX, TECH_INTERVENE_BONUS, holdsTechPower, techLean } from "./ruleNumbers.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame } from "./test/mapGames.ts";
import { firstWaiting } from "./test/playEasy.ts";
import { once } from "./test/shared.ts";
import { applyTo } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import type { TestState } from "./test/testGames.ts";

const rules = FIRST_DECK_RULESET;

/** SAE's first action menu in a six-region Easy game: a real decision on the engine's stack. */
const firstMenu = once(() =>
  firstWaiting(rules, newSixRegionMapGame(5), EASY_WEIGHTS, seededRandom(5), "chooseAction", "sae"),
);

/** SAE's first action menu, offering only an intervention in Mexico (LIO holds 2 there), the marker at `marker`. */
function menuAt(marker: number, escalation = 2): TestState {
  const state = JSON.parse(JSON.stringify(firstMenu())) as TestState;
  const influence = (state.public.influence ?? []).filter((e) => e.country !== "mexico");
  state.public.influence = [...influence, { country: "mexico", lio: 2, sae: 0 }];
  state.public.techRace = { ...state.public.techRace!, marker, bonus: [] };
  state.public.escalation = escalation;
  state.public.pending = state.public.pending.map((d) =>
    d.side === "sae" && d.kind === "chooseAction" && "points" in d.options
      ? { ...d, options: { points: d.options.points, actions: ["intervene"], targets: ["mexico"] } }
      : d,
  );
  return state;
}

/** SAE's intervention in Mexico in `state`: its intervened event, and the crises the answer brought. */
function intervene(state: TestState): { event: Intervened; crises: Side[] } {
  const { events } = applyTo(rules, state, {
    decisionId: state.public.pending.find((d) => d.side === "sae")!.id,
    side: "sae",
    value: { kind: "chooseAction", action: "intervene", country: "mexico" },
  });
  const event = events.find((e): e is Intervened => e.kind === "intervened")!;
  const crises = events.flatMap((e) => (e.kind === "escalationCrisis" ? [e.side] : []));
  return { event, crises };
}

describe("the rule numbers the AI shares with the engine", () => {
  it("the tech lean counts the steps the marker leans each side's way", () => {
    expect(techLean(menuAt(3).public, "sae")).toBe(3);
    expect(techLean(menuAt(3).public, "lio")).toBe(-3);
    expect(techLean(menuAt(0).public, "lio")).toBe(0);
  });

  it("a side holds the intervention bonus exactly when the engine adds TECH_INTERVENE_BONUS to its result", () => {
    for (let marker = -4; marker <= 4; marker++) {
      const state = menuAt(marker);
      const { event } = intervene(state);
      const holds = holdsTechPower(state.public, "sae", "intervene");
      expect(event.tech ?? 0, `marker ${marker}`).toBe(holds ? TECH_INTERVENE_BONUS : 0);
      expect(event.result, `marker ${marker}`).toBe(
        event.draw + event.points - 2 * event.stability + (event.tech ?? 0),
      );
    }
    expect(holdsTechPower(menuAt(2).public, "sae", "intervene")).toBe(true);
    expect(holdsTechPower(menuAt(1).public, "sae", "intervene")).toBe(false);
  });

  it("an intervention in a battleground one short of ESCALATION_MAX is the intervening side's crisis", () => {
    const state = menuAt(0, ESCALATION_MAX - 1);
    expect(causesOwnCrisis(viewFor(state, "sae"), "mexico")).toBe(true);
    expect(intervene(state).crises).toEqual(["sae"]);
    expect(intervene(menuAt(0, ESCALATION_MAX - 2)).crises).not.toContain("sae");
  });
});
