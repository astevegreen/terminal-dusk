// The tech race's words for the status strip and the panel (#882): who holds which step, and the phone's and the large
// screen's labels, from the marker and the map's named steps.
import { describe, expect, it } from "vitest";
import {
  extraPlayStep,
  heldNames,
  holder,
  joinNames,
  STEP_POWER,
  stepHolderText,
  stepPowers,
  techLong,
  techSentence,
  techShort,
} from "./techRace.ts";
import type { TechView } from "./techRace.ts";

const STEPS = [
  { name: "Networks and Orbit", cost: 1 },
  { name: "AI", cost: 2 },
  { name: "Hypersonics", cost: 3 },
  { name: "Quantum Computing", cost: 4 },
];
const POWERS = [["realign"], ["intervene"], ["extraPlay"], ["quantum"]] as const;
const at = (marker: number): TechView => ({ marker, steps: STEPS, success: 4, powers: POWERS });

describe("who holds a step", () => {
  it("is the side the marker favours, for its step and every step below it", () => {
    expect([1, 2, 3, 4].map((step) => holder(-2, step))).toEqual(["lio", "lio", null, null]);
    expect([1, 2, 3, 4].map((step) => holder(3, step))).toEqual(["sae", "sae", "sae", null]);
  });
  it("is nobody at parity", () => {
    expect([1, 2, 3, 4].map((step) => holder(0, step))).toEqual([null, null, null, null]);
  });
  it("is said in words for the panel", () => {
    expect(stepHolderText(-1, 1)).toBe("LIO holds it");
    expect(stepHolderText(-1, 2)).toBe("nobody holds it");
  });
});

describe("the phone's label", () => {
  it.each([
    [-1, "Tech LIO +1"],
    [4, "Tech SAE +4"],
    [0, "Tech even"],
  ])("at marker %i reads %s", (marker, words) => {
    expect(techShort(marker)).toBe(words);
  });
});

describe("the large screen's label", () => {
  it("names the held step: LIO holds Networks and Orbit", () => {
    expect(techLong(at(-1))).toBe("LIO holds Networks and Orbit");
  });
  it("names every held step, the first from parity first", () => {
    expect(heldNames(at(3))).toEqual(["Networks and Orbit", "AI", "Hypersonics"]);
    expect(techLong(at(3))).toBe("SAE holds Networks and Orbit, AI and Hypersonics");
  });
  it("says the race is even at parity", () => {
    expect(techLong(at(0))).toBe("Tech race even");
    expect(techSentence(at(0))).toContain("neither side holds a step");
  });
  it("joins names with commas and an 'and'", () => {
    expect(joinNames(["a"])).toBe("a");
    expect(joinNames(["a", "b"])).toBe("a and b");
    expect(joinNames([])).toBe("");
  });
});

describe("what each step gives", () => {
  it("has the design file's power for each of the four named steps", () => {
    expect([1, 2, 3, 4].map((step) => stepPowers(at(0), step))).toEqual([
      [STEP_POWER.realign],
      [STEP_POWER.intervene],
      [STEP_POWER.extraPlay],
      [STEP_POWER.quantum],
    ]);
    expect(STEP_POWER.realign).toBe("+1 to the side's total in each realignment it starts");
  });
  it("reads the step's powers from the frame's track, so a renamed step keeps its power", () => {
    const renamed: TechView = { ...at(0), steps: STEPS.map((step, i) => ({ ...step, name: `Renamed ${i + 1}` })) };
    expect([1, 2, 3, 4].map((step) => stepPowers(renamed, step))).toEqual(
      [1, 2, 3, 4].map((step) => stepPowers(at(0), step)),
    );
  });
  it("lists every power of a step that gives several, and none for a step past the track's end", () => {
    const short: TechView = {
      ...at(0),
      steps: STEPS.slice(0, 2),
      powers: [["realign"], ["intervene", "extraPlay", "quantum"]],
    };
    expect(stepPowers(short, 2)).toEqual([STEP_POWER.intervene, STEP_POWER.extraPlay, STEP_POWER.quantum]);
    expect(stepPowers(short, 3)).toEqual([]);
  });
});

describe("the step that gives the extra play", () => {
  it("is named from the frame's track: Hypersonics today", () => {
    expect(extraPlayStep(at(0))).toBe("Hypersonics");
  });
  it("shows a renamed step's new name, and follows the power to another step", () => {
    const steps = STEPS.map((step, i) => ({ ...step, name: `Renamed ${i + 1}` }));
    expect(extraPlayStep({ ...at(0), steps })).toBe("Renamed 3");
    expect(extraPlayStep({ ...at(0), steps, powers: [["realign"], ["extraPlay"], ["intervene"], ["quantum"]] })).toBe(
      "Renamed 2",
    );
  });
  it("is nothing when no step gives it", () => {
    expect(extraPlayStep({ ...at(0), powers: [["realign"], ["intervene"], [], ["quantum"]] })).toBeUndefined();
  });
});
