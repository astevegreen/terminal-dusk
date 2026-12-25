// A region zoom panned so no country's middle is under the folded tab or the chips (#1106, Decision (architect)):
// pure maths on a 400 by 300 map area, with the tab over its bottom left and the view at scale 1, so a country's
// layout point is where it is drawn.
import { describe, expect, it } from "vitest";
import { clearedZoom, clearOfFoot } from "./clearFoot.ts";
import type { FootClearing } from "./clearFoot.ts";
import type { View } from "./fitTransform.ts";
import type { Point, Rect } from "./layout.ts";

const VIEW: View = { scale: 1, x: 0, y: 0 };
const TAB: Rect = { x: 0, y: 240, w: 100, h: 60 };
/** A region well clear of every side of the open part. */
const MIDDLE: Rect = { x: 150, y: 80, w: 100, h: 60 };

/** A clamp that keeps the view's moves between these, as the map's edges do. */
const within =
  (x: [number, number], y: [number, number]) =>
  (view: View): View => ({
    scale: view.scale,
    x: Math.min(x[1], Math.max(x[0], view.x)),
    y: Math.min(y[1], Math.max(y[0], view.y)),
  });
const FREE = within([-500, 500], [-500, 500]);
/** The map at its left and top edges' limits: it can only be moved up. */
const UP_ONLY = within([0, 0], [-500, 0]);

const map = (countries: Point[], over: Partial<FootClearing> = {}): FootClearing => ({
  covers: [TAB],
  countries,
  extent: MIDDLE,
  half: { w: 20, h: 20 },
  drawn: { w: 10, h: 8 },
  open: { x: 0, y: 20, w: 400, h: 230 },
  screen: { w: 400, h: 300 },
  clamp: FREE,
  ...over,
});

describe("clearOfFoot (#1106)", () => {
  it("keeps the view itself when no country's middle is under a cover", () => {
    const clear = map([
      { x: 200, y: 100 },
      { x: 50, y: 230 },
      { x: 120, y: 270 },
      { x: 50, y: 320 },
    ]);
    expect(clearOfFoot(VIEW, clear)).toBe(VIEW);
  });

  it("moves a neighbour under the tab off the bottom, its whole box, when that is the shortest way", () => {
    // Down 31 px; up it would be 51, right 51, left 71.
    expect(clearOfFoot(VIEW, map([{ x: 50, y: 290 }]))).toEqual({ scale: 1, x: 0, y: 31 });
  });

  it("moves it up past the tab where the map's edge keeps it from going down or sideways", () => {
    expect(clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { clamp: UP_ONLY }))).toEqual({ scale: 1, x: 0, y: -11 });
  });

  it("goes on past a chip above the tab rather than leaving the country under that", () => {
    const covers = [TAB, { x: 0, y: 200, w: 80, h: 40 }];
    const view = clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { covers, clamp: UP_ONLY }));
    expect(view).toEqual({ scale: 1, x: 0, y: -51 });
  });

  it("moves sideways first where moving up alone would bring another country under the tab from below", () => {
    // The second country, just under the screen, would come up into the tab; 40 px to the right takes it past it.
    const countries = [
      { x: 50, y: 250 },
      { x: 70, y: 305 },
    ];
    const clamp = within([0, 40], [-500, 0]);
    expect(clearOfFoot(VIEW, map(countries, { clamp }))).toEqual({ scale: 1, x: 40, y: -11 });
  });

  it("takes a move that puts only the region's tap targets, not what is drawn, further under the header", () => {
    // The region's top targets start at the header's edge: up 11 px hides 11 of their 40 px, and none of the badges.
    const extent = { x: 150, y: 40, w: 100, h: 60 };
    const view = clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { extent, clamp: UP_ONLY }));
    expect(view).toEqual({ scale: 1, x: 0, y: -11 });
  });

  it("takes a longer move that keeps the region's tap targets before a shorter one that keeps only what is drawn", () => {
    // Up 11 px hides part of the top targets; 51 px to the right hides nothing.
    const extent = { x: 150, y: 40, w: 100, h: 60 };
    const clamp = within([0, 500], [-500, 0]);
    expect(clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { extent, clamp }))).toEqual({ scale: 1, x: 51, y: 0 });
  });

  it("refuses a move that would put what is drawn of the region under the header", () => {
    const extent = { x: 150, y: 30, w: 100, h: 60 };
    expect(clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { extent, clamp: UP_ONLY }))).toBe(VIEW);
  });

  it("refuses a move that would push the region off a side, and takes the other side's", () => {
    // Only sideways: right is the shorter, but the region already reaches the right edge.
    const sideways = within([-500, 500], [0, 0]);
    const extent = { x: 280, y: 80, w: 100, h: 60 };
    const view = clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { extent, clamp: sideways }));
    expect(view).toEqual({ scale: 1, x: -71, y: 0 });

    const wide = { x: 20, y: 80, w: 360, h: 60 };
    expect(clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { extent: wide, clamp: sideways }))).toBe(VIEW);
  });

  it("keeps the view when the map can't move, or when the caller allows none of the moves", () => {
    const stuck = map([{ x: 50, y: 250 }], { clamp: within([0, 0], [0, 0]) });
    expect(clearOfFoot(VIEW, stuck)).toBe(VIEW);
    expect(clearOfFoot(VIEW, map([{ x: 50, y: 250 }], { allowed: () => false }))).toBe(VIEW);
  });
});

describe("clearedZoom, with the move's notes at the top right (#972, #1106)", () => {
  // The region reaches in under the notes' width, 5 px below their bottom: a pan up of 11 px would put it under them.
  const extent = { x: 150, y: 105, w: 150, h: 60 };
  const zoom = (notes: number): View =>
    clearedZoom(VIEW, {
      extent,
      frame: { extent, countries: [{ x: 50, y: 250 }], footCovers: () => [TAB] },
      plaque: { w: 60, h: 44 },
      badge: { w: 26, h: 17 },
      screen: { w: 400, h: 300 },
      rooms: { room: 100, bare: 20, notes, foot: 50 },
      clamp: UP_ONLY,
    });

  it("pans a neighbour clear of the tab where the region stays clear of the notes", () => {
    expect(zoom(0)).toEqual({ scale: 1, x: 0, y: -11 });
  });

  it("keeps the view where every pan would put the region under the notes", () => {
    expect(zoom(150)).toBe(VIEW);
  });
});
