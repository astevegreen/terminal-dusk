// What each tech race step gives, for a screen (docs/design/tech-race.md, "What each step gives"): techStepPowers finds
// a step's powers by its place on the track, the same steps the rules check, never by the step's name. So a renamed
// or shorter track still names the powers the engine applies.
import { describe, expect, it } from "vitest";
import { techStepPowers } from "./index.ts";
import type { GameState, MapTechRace, TechPower } from "./index.ts";
import { AI_STEP, extraPlayer, NETWORKS, quantumHolder, techHolds } from "./techRace.ts";
import { raceGame, TECH_RACE } from "./test/techRace.ts";

/** A track of `count` steps named only by their number, costing 1 each, with Escalation at `escalateAt`. */
const track = (count: number, escalateAt: number): MapTechRace => ({
  steps: Array.from({ length: count }, (_, i) => ({ name: `Step ${i + 1}`, cost: 1 })),
  success: 4,
  escalateAt,
});

/** A tech race game at LIO's first play on `race`, with the marker `marker` steps towards SAE's end. */
function onTrack(race: MapTechRace, marker: number): GameState {
  const state = raceGame({ marker });
  return { ...state, public: { ...state.public, map: { ...state.public.map!, techRace: race } } };
}

/** The step numbers 1 to the track's length. */
const numbers = (race: MapTechRace): number[] => race.steps.map((_, i) => i + 1);

describe("what each tech race step gives", () => {
  it("is one power a step on the design file's track, the first from parity first", () => {
    expect(numbers(TECH_RACE).map((step) => techStepPowers(TECH_RACE, step))).toEqual([
      ["realign"],
      ["intervene"],
      ["extraPlay"],
      ["quantum"],
    ]);
  });

  it("follows the step's place, not its name", () => {
    const renamed = track(4, 3);
    expect(numbers(renamed).map((step) => techStepPowers(renamed, step))).toEqual(
      numbers(TECH_RACE).map((step) => techStepPowers(TECH_RACE, step)),
    );
  });

  it("puts the extra play on the track's Escalation step and Quantum Computing's powers on its last", () => {
    const race = track(5, 4);
    expect(numbers(race).map((step) => techStepPowers(race, step))).toEqual([
      ["realign"],
      ["intervene"],
      [],
      ["extraPlay"],
      ["quantum"],
    ]);
  });

  it("gives a step every power it carries on a short track", () => {
    const race = track(2, 2);
    expect(techStepPowers(race, 1)).toEqual(["realign"]);
    expect(techStepPowers(race, 2)).toEqual(["intervene", "extraPlay", "quantum"]);
  });

  it("gives nothing for a step the track doesn't have", () => {
    expect(techStepPowers(TECH_RACE, 0)).toEqual([]);
    expect(techStepPowers(TECH_RACE, 5)).toEqual([]);
    expect(techStepPowers(track(1, 1), 2)).toEqual([]);
  });
});

describe("the step a screen names is the step the rules apply", () => {
  const race = track(5, 4);
  const stepOf = (power: TechPower): number =>
    numbers(race).find((step) => techStepPowers(race, step).includes(power))!;

  it("offers the extra play first on the step it names for the extra play", () => {
    const step = stepOf("extraPlay");
    expect(extraPlayer(onTrack(race, step - 1))).toBeNull();
    expect(extraPlayer(onTrack(race, step))).toBe("sae");
  });

  it("gives Quantum Computing's opening pick first on the step it names for it", () => {
    const step = stepOf("quantum");
    expect(quantumHolder(onTrack(race, step - 1).public)).toBeNull();
    expect(quantumHolder(onTrack(race, step).public)).toBe("sae");
  });

  it("names the realignment and intervention steps the rules check", () => {
    expect([stepOf("realign"), stepOf("intervene")]).toEqual([NETWORKS, AI_STEP]);
    const pub = onTrack(race, AI_STEP).public;
    expect([techHolds(pub, "sae", stepOf("intervene")), techHolds(pub, "sae", AI_STEP + 1)]).toEqual([true, false]);
  });
});
