// Where a country's details box opens (#772, #839): inside the visible part of the map area, whatever the zoom.
import { describe, expect, it } from "vitest";
import { DETAILS_GAP, DETAILS_W, detailsPlace } from "./detailsPlace.ts";
import type { DetailsPlace } from "./detailsPlace.ts";
import type { Rect, Size } from "./layout.ts";
import { PLAQUE } from "./markerForm.ts";

const IDENTITY = { scale: 1, x: 0, y: 0 };
const BOX: Size = { w: DETAILS_W, h: 227 };
/** The phone's visible map: 844 wide, below a 34 px region header, above the hand strip. */
const PHONE: Rect = { x: 0, y: 34, w: 844, h: 240 };
const WIDE: Rect = { x: 0, y: 0, w: 1280, h: 600 };
const at = (x: number, y: number) => ({ x, y });

/** The box's rectangle on screen for a placement of `box` at the country `c`. */
function rectOf(c: { x: number; y: number }, p: DetailsPlace, box: Size): Rect {
  const h = Math.min(box.h, p.maxH ?? box.h);
  const x = p.side === "right" ? c.x + PLAQUE.w / 2 + 8 : c.x - PLAQUE.w / 2 - 8 - box.w;
  const y = p.grow === "down" ? c.y - PLAQUE.h / 2 : c.y + PLAQUE.h / 2 - h;
  return { x: x + p.dx, y: y + p.dy, w: box.w, h };
}
function expectInside(r: Rect, area: Rect): void {
  expect(r.x).toBeGreaterThanOrEqual(area.x);
  expect(r.y).toBeGreaterThanOrEqual(area.y);
  expect(r.x + r.w).toBeLessThanOrEqual(area.x + area.w);
  expect(r.y + r.h).toBeLessThanOrEqual(area.y + area.h);
}
const place = (c: { x: number; y: number }, area: Rect, box = BOX): DetailsPlace =>
  detailsPlace(c, IDENTITY, PLAQUE, area, box);

describe("detailsPlace", () => {
  it("leaves a box that already fits where it was: right and down from a top-left country, no shift", () => {
    expect(place(at(100, 100), WIDE)).toEqual({ side: "right", grow: "down", dx: 0, dy: 0 });
  });
  it("opens left and up from a bottom-right country that has the room, as before", () => {
    expect(place(at(1280 - DETAILS_W, 500), WIDE)).toEqual({ side: "left", grow: "up", dx: 0, dy: 0 });
  });
  it("a Belarus-like country low on the phone's map: neither way fits whole, so the box moves down inside the area, Close above the hand strip", () => {
    const c = at(500, 210);
    const p = place(c, PHONE);
    expectInside(rectOf(c, p, BOX), PHONE);
    expect(p.maxH).toBeUndefined();
  });
  it("a Ukraine-like country high on the phone's map: the box lies inside the area, however it is placed", () => {
    const c = at(400, 60);
    const p = place(c, PHONE);
    expectInside(rectOf(c, p, BOX), PHONE);
  });
  it("tries the other way up or down before moving the box: down when up would pass the top, up when down would pass the bottom", () => {
    const area: Rect = { x: 0, y: 0, w: 844, h: 400 };
    // Split high, so the country counts as in the bottom half and "up" is the usual way: up does not fit, down does.
    expect(detailsPlace(at(100, 100), IDENTITY, PLAQUE, area, BOX, 50)).toEqual({
      side: "right",
      grow: "down",
      dx: 0,
      dy: 0,
    });
    // Split low, so "down" is the usual way: down does not fit, up does.
    expect(detailsPlace(at(100, 300), IDENTITY, PLAQUE, area, BOX, 350)).toEqual({
      side: "right",
      grow: "up",
      dx: 0,
      dy: 0,
    });
  });
  it("splits up from down at the given line, not the middle of the shortened area: a card in play's tab changes nothing where the box fits", () => {
    // The map area is 600 tall; the tab takes the bottom 56, so the area that fits is 544 tall.
    const fit: Rect = { x: 0, y: 0, w: 1280, h: 544 };
    const c = at(100, 290);
    // The area's own middle (272) would send this country up; the map's middle (300) says down, and down fits.
    expect(detailsPlace(c, IDENTITY, PLAQUE, fit, BOX)).toMatchObject({ grow: "up" });
    expect(detailsPlace(c, IDENTITY, PLAQUE, fit, BOX, 300)).toEqual({ side: "right", grow: "down", dx: 0, dy: 0 });
  });
  it("a country near the left edge opens right, and near the right edge opens left, each whole inside the area", () => {
    for (const c of [at(20, 120), at(824, 120), at(20, 200), at(824, 200)]) {
      const p = place(c, PHONE);
      expectInside(rectOf(c, p, BOX), PHONE);
      expect(p.side).toBe(c.x < 400 ? "right" : "left");
    }
  });
  it("a country at the top and at the bottom edge keeps the whole box on screen", () => {
    for (const c of [at(300, 34), at(300, 274)]) expectInside(rectOf(c, place(c, PHONE), BOX), PHONE);
  });
  it("moves along the edge when neither side has room across", () => {
    const narrow: Rect = { x: 0, y: 0, w: 260, h: 400 };
    const c = at(130, 100);
    const p = place(c, narrow);
    expectInside(rectOf(c, p, BOX), narrow);
    expect(p.side).toBe("right");
    expect(p.dx).not.toBe(0);
  });
  it("a box taller than the map pins to the top of the map area and shrinks to it, to scroll inside itself", () => {
    const area: Rect = { x: 0, y: 34, w: 844, h: 150 };
    const c = at(400, 120);
    const p = place(c, area);
    expect(p.maxH).toBe(150);
    const r = rectOf(c, p, BOX);
    expect(r.y).toBe(34);
    expectInside(r, area);
  });
  it("reads the country's place on screen from the view, not the layout", () => {
    const view = { scale: 2, x: -100, y: -50 };
    const p = detailsPlace(at(150, 100), view, PLAQUE, WIDE, BOX);
    // On screen the country is at (200, 150): the same answer as that screen point.
    expect(p).toEqual(place(at(200, 150), WIDE));
  });
  it("uses the gap it is given, scaled on a big screen: the right side stops fitting where the scaled gap no longer leaves room", () => {
    const area: Rect = { x: 0, y: 0, w: 1280, h: 600 };
    // A country whose box just fits to the right with the 1280x800 gap of 8 px: PLAQUE.w / 2 + 8 + DETAILS_W.
    const x = 1280 - PLAQUE.w / 2 - 8 - DETAILS_W;
    expect(detailsPlace(at(x, 100), IDENTITY, PLAQUE, area, BOX)).toMatchObject({ side: "right" });
    // With the gap of 2.7 x 8 = 21.6 px (3840x2160) the same country has no room on the right, so the box opens left.
    expect(detailsPlace(at(x, 100), IDENTITY, PLAQUE, area, BOX, undefined, DETAILS_GAP * 2.7)).toMatchObject({
      side: "left",
    });
  });
});
