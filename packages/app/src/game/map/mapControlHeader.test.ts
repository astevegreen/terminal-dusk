// The region header and the drawn map's view (#773), with stand-in elements: zoomed in past the whole map, the view
// fits itself below the header, so no country of the region shown hides under it; and as the view settles the
// controller says which region it is on: the one last zoomed to, or after the player moves the map, the one at the
// middle of the room below the header.
import { describe, expect, it } from "vitest";
import { mapOn } from "../../test/fakeElement.ts";
import { clampView, revealView } from "./fitTransform.ts";
import type { SavedView, MapFrame } from "./mapControl.ts";
import { framePad, PLAQUE } from "./markerForm.ts";

const content = { w: 1000, h: 560 };
/** The header covers the top 46 px of the map area. */
const ROOM = 46;
const WEST = { x: 120, y: 100, w: 200, h: 300 };
const EAST = { x: 620, y: 100, w: 200, h: 300 };

function setUp(saved: SavedView = { current: null }, size: [number, number] = [500, 400]) {
  const shown: string[] = [];
  const frame: MapFrame = {
    extent: { x: 100, y: 100, w: 800, h: 360 },
    countries: [],
    regions: [
      { id: "west", x: 0, y: 0, w: 500, h: 560 },
      { id: "east", x: 500, y: 0, w: 500, h: 560 },
    ],
    headerRoom: () => ROOM,
    onRegion: (id) => shown.push(id),
  };
  return { ...mapOn(content, saved, size, frame), shown };
}

/** Where `rect`'s top and bottom edges are drawn. */
const drawn = (view: { scale: number; y: number }, rect: { y: number; h: number }) => ({
  top: rect.y * view.scale + view.y,
  bottom: (rect.y + rect.h) * view.scale + view.y,
});
const pad = framePad(PLAQUE);

describe("zooming to a region, with the header over the top of the map (#773)", () => {
  it("shows the region's countries below the header with room for their plaques, and names it", () => {
    const { control, view, wrapper, shown } = setUp();
    control.show(WEST, "west");
    expect(control.isWhole()).toBe(false);
    expect(wrapper.dataset["whole"]).toBe("false");
    const { top, bottom } = drawn(view(), WEST);
    expect(top).toBeGreaterThanOrEqual(ROOM + pad.h - 0.001);
    expect(bottom).toBeLessThanOrEqual(400);
    expect(shown.at(-1)).toBe("west");
    expect(control.region()).toBe("west");
  });

  it("always zooms past the whole map, even for a region that frames no closer", () => {
    const { control, view } = setUp();
    const whole = view().scale;
    control.show({ x: 100, y: 100, w: 800, h: 360 }, "west");
    expect(view().scale).toBeCloseTo(whole * 1.05);
    expect(control.isWhole()).toBe(false);
  });

  it("leaves the whole map where it was: the header shows only zoomed in", () => {
    const { control, view } = setUp();
    const whole = view();
    control.show(EAST, "east");
    control.whole();
    expect(view()).toEqual(whole);
    expect(control.top()).toBe(0);
  });

  it("keeps the region it zoomed to even where the map's edge keeps it off centre", () => {
    const { control, shown } = setUp();
    // A sliver at the map's left edge, named for the eastern region: the view cannot centre on it.
    control.show({ x: 0, y: 200, w: 20, h: 20 }, "east");
    expect(shown.at(-1)).toBe("east");
  });

  it("names the region at the view's middle once the player moves the map", () => {
    const { control, shown, pointer } = setUp();
    control.show(WEST, "west");
    pointer("pointerdown", 1, 400, 200);
    pointer("pointermove", 1, -2000, 200);
    // Not until the drag ends.
    expect(shown.at(-1)).toBe("west");
    pointer("pointerup", 1, -2000, 200);
    expect(shown.at(-1)).toBe("east");
    expect(control.region()).toBe("east");
  });

  it("stops a drag or pinch from moving the map's top further down than the header", () => {
    const { control, view, pointer } = setUp();
    control.show(WEST, "west");
    pointer("pointerdown", 1, 200, 100);
    pointer("pointermove", 1, 200, 2000);
    pointer("pointerup", 1, 200, 2000);
    expect(view().y).toBeCloseTo(ROOM);
    expect(control.top()).toBe(ROOM);
  });

  it("fits a focus zoom for a decision below the header too, and names it", () => {
    // The zoom a badge's tap makes while a decision asks for a country.
    const { control, view, shown } = setUp();
    expect(control.frame(EAST, "east")).toBe(true);
    expect(drawn(view(), EAST).top).toBeGreaterThanOrEqual(ROOM + pad.h - 0.001);
    expect(shown.at(-1)).toBe("east");
    control.whole();
    expect(control.focus({ x: 0, y: 0, w: 400, h: 300 }, { x: 200, y: 60 }, 1)).toBe(true);
    expect(view().y).toBeLessThanOrEqual(ROOM);
    expect(60 * view().scale + view().y).toBeGreaterThanOrEqual(ROOM);
    expect(shown.at(-1)).toBe("west");
  });

  it("reveals a country the keyboard reaches below the header", () => {
    const { control, view } = setUp({ current: { scale: 2, x: -100, y: -400 } });
    const marker = { x: 100, y: 200, w: 30, h: 20 };
    control.reveal(marker);
    expect(drawn(view(), marker).top).toBeGreaterThanOrEqual(ROOM);
  });

  it("stays below the header when the map area is resized", () => {
    const { control, view, viewport, pointer } = setUp();
    control.show(WEST, "west");
    pointer("pointerdown", 1, 200, 100);
    pointer("pointermove", 1, 200, 2000);
    pointer("pointerup", 1, 200, 2000);
    viewport.clientWidth = 600;
    control.resize();
    expect(view().y).toBeCloseTo(ROOM);
    expect(control.region()).toBe("west");
  });
});

describe("the clamps below a header", () => {
  const bounds = { content, viewport: { w: 500, h: 400 }, header: { room: ROOM, past: 0.6 } };

  it("let a view past the given zoom come down only to the header", () => {
    expect(clampView({ scale: 1, x: 0, y: 500 }, bounds).y).toBe(ROOM);
    expect(clampView({ scale: 1, x: 0, y: -900 }, bounds).y).toBe(400 - 560);
  });

  it("leave a view at or under it as they were", () => {
    expect(clampView({ scale: 0.5, x: 0, y: 500 }, bounds).y).toBe(400 - 280);
  });

  it("reveal a rectangle below the header's room and its margin", () => {
    const view = revealView({ scale: 1, x: 0, y: -100 }, { x: 10, y: 110, w: 10, h: 10 }, bounds);
    expect(110 + view.y).toBe(ROOM + 8);
  });
});
