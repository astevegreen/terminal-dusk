// The coach panel keeps clear of the countries it asks the player to tap, and of the chips and banners that would cover
// its words (#1081). Phone sideways (844x390): the clear area is 70 to 334, as in coachPlace.test.ts.
import { describe, expect, it } from "vitest";
import { placeClear } from "./coachAvoid.ts";
import { overlaps, type Box, type Placing } from "./coachPlace.ts";

const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});
const area: Box = { left: 4, top: 70, right: 840, bottom: 334 };
const phone = (over: Partial<Placing>): Placing => ({
  area,
  keepOut: [],
  width: 300,
  height: 180,
  target: null,
  ...over,
});
const panelOf = (input: Placing, place: { left: number; top: number; height: number }): Box =>
  box(place.left, place.top, input.width, place.height);
const centre = (b: Box) => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });
const holds = (b: Box, glow: Box): boolean => {
  const c = centre(glow);
  return c.x > b.left && c.x < b.right && c.y > b.top && c.y < b.bottom;
};

describe("a coach panel with glowing countries to tap (#1081)", () => {
  // Where the fixed place (top right) would be: glowing countries lie right under it.
  const glow = [box(600, 90, 40, 30), box(700, 100, 40, 30), box(560, 200, 40, 30)];

  it("stays off every glowing country when a place with room exists", () => {
    const input = phone({});
    const place = placeClear(input, [glow]);
    const panel = panelOf(input, place);
    for (const g of glow) expect(holds(panel, g)).toBe(false);
    expect(panel.left).toBeGreaterThanOrEqual(area.left);
    expect(panel.right).toBeLessThanOrEqual(area.right);
    expect(panel.top).toBeGreaterThanOrEqual(area.top);
    expect(panel.top + place.height).toBeLessThanOrEqual(area.bottom);
  });

  it("stays beside the piece it points at, off the glowing countries too", () => {
    const target = box(150, 170, 56, 44);
    const input = phone({ target });
    const place = placeClear(input, [glow]);
    const panel = panelOf(input, place);
    expect(overlaps(panel, target)).toBe(false);
    for (const g of glow) expect(holds(panel, g)).toBe(false);
    expect(place.beside).toBe(true);
  });

  it("keeps clear of chips and a banner in the corner, so nothing lies over its words", () => {
    const chips = [box(640, 72, 196, 40), box(640, 116, 196, 40)];
    const input = phone({});
    const panel = panelOf(input, placeClear(input, [chips]));
    for (const chip of chips) expect(overlaps(panel, chip)).toBe(false);
  });

  it("gives up the whole boxes before the centres: a panel may touch a glowing country's edge", () => {
    // Glowing countries all over the middle: only their centres are kept clear when the boxes leave no room.
    const row = Array.from({ length: 14 }, (_, i) => box(8 + i * 60, 150, 56, 44));
    const input = phone({});
    const panel = panelOf(input, placeClear(input, [row, row.map((b) => box(centre(b).x - 3, centre(b).y - 3, 6, 6))]));
    for (const g of row) expect(holds(panel, g)).toBe(false);
  });

  it("falls back to the plain place when nothing at all is free", () => {
    const everywhere = [box(0, 0, 844, 390)];
    const input = phone({});
    expect(placeClear(input, [everywhere])).toEqual(placeClear(input, []));
  });
});
