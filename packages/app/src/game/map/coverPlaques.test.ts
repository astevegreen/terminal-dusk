import { describe, expect, it } from "vitest";
import { coveredPlaques, meets } from "./coverPlaques.ts";

const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

describe("meets", () => {
  it("is true for boxes that share area, false for ones that only touch or lie apart", () => {
    expect(meets(box(0, 0, 10, 10), box(5, 5, 15, 15))).toBe(true);
    expect(meets(box(0, 0, 10, 10), box(10, 0, 20, 10))).toBe(false);
    expect(meets(box(0, 0, 10, 10), box(0, 11, 10, 20))).toBe(false);
  });
});

describe("coveredPlaques", () => {
  const header = box(0, 0, 100, 40);
  const credit = box(60, 90, 100, 100);

  it("marks each plaque under any cover, and only those", () => {
    const plaques = [box(10, 30, 40, 50), box(10, 60, 40, 80), box(70, 85, 95, 95)];
    expect(coveredPlaques(plaques, [header, credit])).toEqual([true, false, true]);
  });

  it("never marks a plaque with no size (a badge's marker, drawn without its plaque)", () => {
    expect(coveredPlaques([box(0, 0, 0, 0)], [header])).toEqual([false]);
  });

  it("marks nothing when nothing covers the map", () => {
    expect(coveredPlaques([box(10, 10, 20, 20)], [])).toEqual([false]);
  });
});
