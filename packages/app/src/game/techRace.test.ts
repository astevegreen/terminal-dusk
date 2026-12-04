// The tech race's words for the status strip and the panel (#882): who holds which step, and the phone's and the large
// screen's labels, from the marker and the map's named steps.
import { describe, expect, it } from "vitest";
import {
  heldNames,
  holder,
  joinNames,
  STEP_POWER,
  stepHolderText,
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
const at = (marker: number): TechView => ({ marker, steps: STEPS, success: 4 });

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
    expect(STEPS.map((step) => STEP_POWER[step.name] !== undefined)).toEqual([true, true, true, true]);
  });
});
