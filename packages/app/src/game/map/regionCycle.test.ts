// The order the header's arrows step through the regions, and which region the view's centre is on (#773).
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { map as fixtureMap } from "../test/mapFixture.ts";
import { layoutFor } from "./layoutFor.ts";
import { nearestRegion, regionCycle, stepRegion } from "./regionCycle.ts";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";

const sixMap = sixRegionMapConfig().setup.map!;
const order = regionCycle(SIX_REGION_LAYOUT, sixMap);

describe("the arrows' order (#773)", () => {
  it("goes round the six-region map from the Americas east, a fixed order", () => {
    expect(order).toEqual([
      "americas",
      "europe",
      "middle-east-north-africa",
      "sub-saharan-africa",
      "eastern-europe-central-asia",
      "east-south-asia",
    ]);
  });

  it("holds every region of any other map once", () => {
    expect(regionCycle(layoutFor(fixtureMap), fixtureMap).toSorted()).toEqual(["east", "west"]);
  });

  it("steps through all six forward and comes round to the first", () => {
    const seen = [order[0]!];
    for (let i = 0; i < order.length; i++) seen.push(stepRegion(order, seen.at(-1), 1)!);
    expect(seen).toEqual([...order, order[0]]);
  });

  it("steps back through all six and wraps from the first to the last", () => {
    const seen = [order[0]!];
    for (let i = 0; i < order.length; i++) seen.push(stepRegion(order, seen.at(-1), -1)!);
    expect(seen).toEqual([order[0], ...order.toReversed()]);
  });

  it("starts at the first or last region when the view is on none yet, and goes nowhere on a map with none", () => {
    expect(stepRegion(order, undefined, 1)).toBe(order[0]);
    expect(stepRegion(order, "atlantis", -1)).toBe(order.at(-1));
    expect(stepRegion([], "europe", 1)).toBeUndefined();
  });
});

describe("the region at the view's centre (#773)", () => {
  const regions = [
    { id: "a", x: 0, y: 0, w: 100, h: 100 },
    { id: "b", x: 120, y: 0, w: 100, h: 100 },
  ];

  it("is the region holding the point", () => {
    expect(nearestRegion(regions, { x: 50, y: 50 })).toBe("a");
    expect(nearestRegion(regions, { x: 125, y: 99 })).toBe("b");
  });

  it("is the nearest region where the point is between or beyond them", () => {
    expect(nearestRegion(regions, { x: 115, y: 50 })).toBe("b");
    expect(nearestRegion(regions, { x: 105, y: 50 })).toBe("a");
    expect(nearestRegion(regions, { x: 500, y: 500 })).toBe("b");
  });

  it("is none without regions, or without their names", () => {
    expect(nearestRegion([], { x: 0, y: 0 })).toBeUndefined();
    expect(nearestRegion([{ x: 0, y: 0, w: 1, h: 1 }], { x: 0, y: 0 })).toBeUndefined();
  });
});
