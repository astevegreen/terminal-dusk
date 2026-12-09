// The real-geography map's artwork (L3, #479), as `pnpm map:build` made it: every country of the six-region game
// has a shape, and the shape is around the country's true place, so each tint sits under the right marker's leader
// line. The borders are one path of lines to a tenth of a unit, inside the size budget.
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { SIX_REGION_LAYOUT } from "../sixRegionLayout.ts";
import { WORLD_SIZE } from "./projection.ts";
import { WORLD_ART } from "./worldArt.ts";

type Ring = readonly (readonly [number, number])[];

/**
 * A path's pieces as absolute points: the build writes only relative `m`, `l` and `z` (each point a step from the one
 * before, to a tenth of a unit), and a `z` puts the pen back at its piece's start.
 */
function ringsOf(d: string): Ring[] {
  const rings: [number, number][][] = [];
  let at: [number, number] = [0, 0];
  let start = at;
  for (const [, command, rest] of d.matchAll(/([mMlz])([^mMlz]*)/g)) {
    if (command === "z") {
      at = start;
      continue;
    }
    if (command === "M") at = [0, 0];
    const n = [...rest!.matchAll(/-?\d*\.?\d+/g)].map((m) => Number(m[0]));
    for (let i = 0; i < n.length; i += 2) {
      at = [Math.round((at[0] + n[i]!) * 10) / 10, Math.round((at[1] + n[i + 1]!) * 10) / 10];
      if (command!.toLowerCase() === "m" && i === 0) {
        start = at;
        rings.push([]);
      }
      rings.at(-1)!.push(at);
    }
  }
  return rings;
}

/** Whether a point is inside a shape, by the even-odd rule over all its rings. */
function inside(rings: Ring[], x: number, y: number): boolean {
  let hits = 0;
  for (const ring of rings)
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length]!;
      if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) hits++;
    });
  return hits % 2 === 1;
}

/** A relative path's numbers, each a step to a tenth of a unit (as short as SVG allows: "3", "1.2", ".5", "-.5"). */
const NUM = /-?(?:\d+(?:\.\d)?|\.\d)/g;
/** A relative path: a first absolute `M` (so shapes can be joined end to end), then `m`, `l` and `z` with only those numbers and spaces between them. */
const SHAPE = /^M[-\d. ]+l[-\d. ]+z(m[-\d. ]+l[-\d. ]+z)*$/;
const BORDER = /^M[-\d. ]+(l[-\d. ]+)?(m[-\d. ]+(l[-\d. ]+)?)*$/;

const map = sixRegionMapConfig().setup.map!;

describe("the world artwork", () => {
  it("is the six-region map's art, with NASA's credit", () => {
    expect(SIX_REGION_LAYOUT.art).toBe(WORLD_ART);
    expect(WORLD_ART.credit).toBe("Blue Marble imagery: NASA Earth Observatory");
  });

  it("has a shape of lines to a tenth of a unit for every country of the game, in relative commands", () => {
    for (const c of map.countries) expect(WORLD_ART.shapes[c.id], c.id).toMatch(SHAPE);
  });

  it("draws shapes joined into one path (a region's tint) where each draws alone, so every shape starts with an absolute move", () => {
    const ids = map.countries.map((c) => c.id);
    const alone = ids.flatMap((id) => ringsOf(WORLD_ART.shapes[id]!));
    expect(ringsOf(ids.map((id) => WORLD_ART.shapes[id]!).join(""))).toEqual(alone);
  });

  it("keeps tenths: most points are not whole numbers, so lines draw smooth at the deepest zoom (#878)", () => {
    const numbers = [...WORLD_ART.borders.matchAll(NUM)].map((m) => m[0]);
    expect(numbers.filter((n) => n.includes(".")).length / numbers.length).toBeGreaterThan(0.7);
  });

  it("puts each country's true place inside its shape", () => {
    const outside = map.countries.filter((c) => {
      const p = SIX_REGION_LAYOUT.places![c.id]!;
      return !inside(ringsOf(WORLD_ART.shapes[c.id]!), p.x, p.y);
    });
    expect(outside.map((c) => c.id)).toEqual([]);
  });

  it("draws the borders as one path of lines to a tenth of a unit, mostly inside the map", () => {
    expect(WORLD_ART.borders).toMatch(BORDER);
    const points = ringsOf(WORLD_ART.borders).flat();
    const within = points.filter(([x, y]) => x >= 0 && x <= WORLD_SIZE.w && y >= 0 && y <= WORLD_SIZE.h);
    expect(within.length / points.length).toBeGreaterThan(0.95);
  });

  it("keeps the shapes and borders under 300 KB (about 150 KB zipped), so the map loads quickly on a phone", () => {
    // Was 300 KB for whole units and 546 KB for tenths of a unit (#878) in absolute commands; relative ones halve that.
    expect(JSON.stringify({ shapes: WORLD_ART.shapes, borders: WORLD_ART.borders }).length).toBeLessThan(300 * 1024);
  });
});
