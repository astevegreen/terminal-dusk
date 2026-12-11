// Where each region's label sits (#773; the standings chips' places since L8, #488). A label keeps its size on screen
// at every zoom and shows on the whole map only, so it is largest in layout units on the phone's whole map: a label
// centred on a point that is clear there is clear on every larger screen too. On the six-region map each label's
// place is hand-picked, clear of every country as drawn, both home boxes, the true-place dots and the other labels.
// On any other map autoLayout leaves room for it at the top of each region.
import { SIDES } from "@terminal-dusk/engine";
import type { Country, GameMap } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { testModeConfig } from "../../testMode/fixture.ts";
import { autoLayout } from "./autoLayout.ts";
import {
  LABEL,
  LABEL_BAND,
  LABEL_ROOM,
  labelSize,
  MARKER,
  contains,
  grow,
  labelAt,
  markerBox,
  markerExtent,
  overlaps,
} from "./layout.ts";
import type { MapLayout, Point, Rect, Size } from "./layout.ts";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";

const sixMap = sixRegionMapConfig().setup.map!;
const testMap = testModeConfig().setup.map!;
/** The 844x390 whole map's zoom (#772); the browser tests check the labels as the app draws them. */
const PHONE_SCALE = 0.288;
/** A badge on screen, the phone's form on the whole map (markers.css). */
const BADGE: Size = { w: 26, h: 18 };

/** A box of `size` screen px centred on `at`, in layout units at the phone's whole map. */
const boxAt = (at: Point, size: Size): Rect => ({
  x: at.x - size.w / PHONE_SCALE / 2,
  y: at.y - size.h / PHONE_SCALE / 2,
  w: size.w / PHONE_SCALE,
  h: size.h / PHONE_SCALE,
});

/** The name a region's label shows on the map: its short name where the layout gives one. */
const shownName = (id: string, name: string): string => SIX_REGION_LAYOUT.regionShort?.[id] ?? name;

describe("each region label's place on the six-region map (#773)", () => {
  const labels = sixMap.regions.map((r): [string, Rect] => [
    r.id,
    boxAt(labelAt(SIX_REGION_LAYOUT, r.id), labelSize(shownName(r.id, r.name))),
  ]);

  it("is centred inside its own region's rectangle, the region's tap zone", () => {
    for (const { id } of sixMap.regions) {
      const rect = SIX_REGION_LAYOUT.regions[id]!;
      const at = labelAt(SIX_REGION_LAYOUT, id);
      expect(contains(rect, { ...at, w: 0, h: 0 }), id).toBe(true);
    }
  });

  it("is given for every region", () => {
    expect(Object.keys(SIX_REGION_LAYOUT.labels!).toSorted()).toEqual(sixMap.regions.map((r) => r.id).toSorted());
  });

  it("plans a name on one line shorter than a name on two (#905), the one-line one as wide as the fullest standing (#1073)", () => {
    expect(labelSize("Europe")).toEqual({ w: 106, h: 23 });
    expect(labelSize("Sub-Saharan Africa")).toEqual(LABEL);
    expect(LABEL).toEqual({ w: 108, h: 37.4 });
  });

  it("shows Eurasia, on one line, for Eastern Europe and Central Asia (the owner's choice, 10 Dec 2026)", () => {
    const id = "eastern-europe-central-asia";
    const name = sixMap.regions.find((r) => r.id === id)!.name;
    expect(name).toBe("Eastern Europe and Central Asia");
    expect(shownName(id, name)).toBe("Eurasia");
    expect(labelSize("Eurasia")).toEqual({ w: 106, h: 23 });
  });

  it("keeps every label clear of every country as drawn on the phone's whole map, at its real size", () => {
    for (const [region, box] of labels) {
      const over = Object.entries(SIX_REGION_LAYOUT.countries)
        .filter(([, p]) => overlaps(box, boxAt(p, BADGE)))
        .map(([country]) => country);
      expect(over, region).toEqual([]);
    }
  });

  it("keeps every label clear of both home boxes and of the other labels", () => {
    for (const [region, box] of labels) {
      for (const side of SIDES)
        expect(overlaps(box, markerBox(SIX_REGION_LAYOUT.homes[side])), `${region} over ${side} home`).toBe(false);
      for (const [other, otherBox] of labels)
        if (other !== region) expect(overlaps(box, otherBox), `${region} over ${other}`).toBe(false);
    }
  });

  it("keeps every label clear of every true-place dot", () => {
    for (const [region, box] of labels)
      for (const [country, p] of Object.entries(SIX_REGION_LAYOUT.places!)) {
        const dot = grow({ x: p.x, y: p.y, w: 0, h: 0 }, 5);
        expect(overlaps(box, dot), `${region} over ${country}'s place`).toBe(false);
      }
  });

  it("keeps every label within what Whole map shows: the countries' reach across, the drawing down (#772)", () => {
    const framed = markerExtent(SIX_REGION_LAYOUT);
    for (const [region, box] of labels) {
      expect(box.x, region).toBeGreaterThanOrEqual(framed.x);
      expect(box.x + box.w, region).toBeLessThanOrEqual(framed.x + framed.w);
      expect(box.y, region).toBeGreaterThanOrEqual(0);
      expect(box.y + box.h, region).toBeLessThanOrEqual(SIX_REGION_LAYOUT.size.h);
    }
  });
});

const country = (id: string, region: string): Country => ({ id, name: id, region, stability: 1, neighbours: [] });

/** A made-up map with scoring: `counts[i]` countries in region i. */
function madeUp(counts: number[]): GameMap {
  const regions = counts.map((_, i) => ({ id: `r${i}`, name: `Region ${i}` }));
  const countries = counts.flatMap((n, i) => Array.from({ length: n }, (_, j) => country(`r${i}c${j}`, `r${i}`)));
  const scoring = {
    track: { end: 20, start: 0 },
    regions: regions.map((r) => ({ region: r.id, present: 1, ahead: 2, all: 3 })),
  };
  return { regions, countries, closingOrder: [], battlegrounds: [], homeBox: { lio: [], sae: [] }, scoring };
}

describe("a label on any other map", () => {
  for (const [name, map] of [
    ["the test map", testMap],
    ["seven uneven regions, one empty", madeUp([1, 5, 0, 12, 2, 3, 7])],
    ["one region of 30 countries", madeUp([30])],
  ] as const) {
    it(`has room under each region's top on ${name}, with every country below its middle`, () => {
      const layout = autoLayout(map);
      for (const region of map.regions) {
        const rect = layout.regions[region.id]!;
        const at = labelAt(layout, region.id);
        expect(at.x, region.id).toBe(rect.x + rect.w / 2);
        expect(at.y, region.id).toBeGreaterThan(rect.y);
        const room = map.scoring === undefined ? 0 : LABEL_ROOM.h;
        for (const c of map.countries.filter((c) => c.region === region.id)) {
          const top = markerBox(layout.countries[c.id]!).y;
          expect(top, c.id).toBeGreaterThan(at.y);
          expect(top, c.id).toBeGreaterThanOrEqual(rect.y + LABEL_BAND + room);
        }
      }
    });
  }

  it("leaves autoLayout as it was on a map without scoring: its countries start right under the name", () => {
    const plain: GameMap = { ...madeUp([2, 3]) };
    delete plain.scoring;
    const layout = autoLayout(plain);
    const rect = layout.regions["r0"]!;
    expect(layout.countries["r0c0"]!.y).toBe(rect.y + LABEL_BAND + MARKER.h / 2);
    expect(labelAt(layout, "r0")).toEqual({ x: rect.x + rect.w / 2, y: rect.y + LABEL_BAND / 2 });
  });

  it("is in the middle of the band at the region's top when a layout gives no places", () => {
    const bare: MapLayout = { ...SIX_REGION_LAYOUT };
    delete bare.labels;
    const rect = bare.regions["europe"]!;
    expect(labelAt(bare, "europe")).toEqual({ x: rect.x + rect.w / 2, y: rect.y + LABEL_BAND / 2 });
  });
});
