// The card in play's folded tab and the drawn map's view (#775, Decision (architect)), with stand-in elements: the tab
// lies over the map area's bottom left, so zoomed in past the whole map, the view fits what it shows above the tab
// and may be dragged up clear of it, as it keeps below the region header (#773). The whole map does not change, so
// the map never refits when the tab comes or goes; a region too tall to zoom into above the tab still zooms in.
import { describe, expect, it } from "vitest";
import { mapOn } from "../../test/fakeElement.ts";
import { clampView, revealView } from "./fitTransform.ts";
import type { MapFrame, SavedView } from "./mapControl.ts";
import type { Point, Rect } from "./layout.ts";
import { framePad, PLAQUE } from "./markerForm.ts";

const content = { w: 1000, h: 560 };
const H = 400;
/** The header covers the top 46 px of the map area, the folded tab the bottom 60. */
const ROOM = 46;
const FOOT = 60;
/** A region at the map's bottom left, as Eastern Europe's countries came down there on a phone. */
const LOW = { x: 120, y: 380, w: 200, h: 120 };
const pad = framePad(PLAQUE);

function setUp(foot: number | null, saved: SavedView = { current: null }) {
  const frame: MapFrame = {
    extent: { x: 100, y: 100, w: 800, h: 360 },
    countries: [],
    regions: [{ id: "all", x: 0, y: 0, w: 1000, h: 560 }],
    headerRoom: () => ROOM,
    ...(foot === null ? {} : { footRoom: () => foot }),
  };
  return mapOn(content, saved, [500, H], frame);
}

/** Where `rect`'s bottom edge is drawn. */
const bottomOf = (view: { scale: number; y: number }, rect: { y: number; h: number }): number =>
  (rect.y + rect.h) * view.scale + view.y;

describe("zoomed in with the card in play folded to its tab over the map's foot (#775)", () => {
  it("frames a badge's region above the tab, with room for its plaques; without the tab's room it would lie under it", () => {
    const withTab = setUp(FOOT);
    expect(withTab.control.frame(LOW, "all")).toBe(true);
    expect(bottomOf(withTab.view(), LOW)).toBeLessThanOrEqual(H - FOOT - pad.h + 0.001);

    const without = setUp(null);
    expect(without.control.frame(LOW, "all")).toBe(true);
    expect(bottomOf(without.view(), LOW)).toBeGreaterThan(H - FOOT - pad.h);
  });

  it("zooms a region arrow's region above the tab too", () => {
    const { control, view } = setUp(FOOT);
    control.show(LOW, "all");
    expect(bottomOf(view(), LOW)).toBeLessThanOrEqual(H - FOOT - pad.h + 0.001);
  });

  it("lets a drag lift the map's bottom up to the tab, not further", () => {
    const { control, view, pointer } = setUp(FOOT);
    control.show(LOW, "all");
    pointer("pointerdown", 1, 200, 300);
    pointer("pointermove", 1, 200, -2000);
    pointer("pointerup", 1, 200, -2000);
    expect(content.h * view().scale + view().y).toBeCloseTo(H - FOOT);
  });

  it("reveals a country the keyboard reaches above the tab", () => {
    const { control, view } = setUp(FOOT, { current: { scale: 2, x: -100, y: -400 } });
    const marker = { x: 300, y: 340, w: 30, h: 20 };
    control.reveal(marker);
    expect(bottomOf(view(), marker)).toBeLessThanOrEqual(H - FOOT);
  });

  it("leaves the whole map as it is, so the map never refits for the tab", () => {
    const withTab = setUp(FOOT);
    const without = setUp(null);
    expect(withTab.view()).toEqual(without.view());
    withTab.control.frame(LOW, "all");
    withTab.control.whole();
    expect(withTab.view()).toEqual(without.view());
  });

  it("still zooms into a region too tall to frame above the tab, as large as the room under the header allows", () => {
    // Above the tab it would frame at or below the whole map's zoom; under the header alone it frames closer.
    const TALL = { x: 400, y: 50, w: 100, h: 500 };
    const withTab = setUp(FOOT);
    const without = setUp(null);
    expect(withTab.control.frame(TALL, "all")).toBe(true);
    expect(without.control.frame(TALL, "all")).toBe(true);
    expect(withTab.view().scale).toBeCloseTo(without.view().scale);
  });
});

describe("the clamps above a folded tab", () => {
  const bounds = { content, viewport: { w: 500, h: H }, header: { room: ROOM, past: 0.6, foot: FOOT } };

  it("let a view past the whole map's zoom go up until its bottom meets the tab", () => {
    expect(clampView({ scale: 1, x: 0, y: -900 }, bounds).y).toBe(H - FOOT - 560);
  });

  it("leave a view at or under it as they were: the whole map may still come down to the screen's bottom", () => {
    expect(clampView({ scale: 0.5, x: 0, y: 500 }, bounds).y).toBe(H - 280);
  });

  it("reveal a rectangle above the tab and its margin", () => {
    const view = revealView({ scale: 1, x: 0, y: -100 }, { x: 10, y: 470, w: 10, h: 20 }, bounds);
    expect(490 + view.y).toBe(H - FOOT - 8);
  });
});

describe("a neighbouring region's country that a region zoom would leave under the tab (#1106)", () => {
  /** The tab's own box at the map area's bottom left, and a point of the screen under it. */
  const TAB: Rect = { x: 0, y: H - FOOT, w: 40, h: FOOT };
  const UNDER = { x: 30, y: H - 10 };
  type View = { scale: number; x: number; y: number };

  function withNeighbour(countries: Point[], covers: Rect[]) {
    const frame: MapFrame = {
      extent: { x: 100, y: 100, w: 800, h: 360 },
      countries,
      regions: [{ id: "all", x: 0, y: 0, w: 1000, h: 560 }],
      headerRoom: () => ROOM,
      footRoom: () => FOOT,
      footCovers: () => covers,
    };
    return mapOn(content, { current: null }, [500, H], frame);
  }

  const isUnder = (view: View, p: Point): boolean => {
    const [x, y] = [p.x * view.scale + view.x, p.y * view.scale + view.y];
    return x > TAB.x && x < TAB.x + TAB.w && y > TAB.y && y < TAB.y + TAB.h;
  };

  it.each([
    ["a region arrow's zoom", (made: ReturnType<typeof withNeighbour>) => made.control.show(LOW, "all")],
    ["a tap's zoom", (made: ReturnType<typeof withNeighbour>) => void made.control.frame(LOW, "all")],
  ])("is panned clear of it by %s, at the same zoom", (_name, zoom) => {
    const plain = withNeighbour([], []);
    zoom(plain);
    const was = plain.view();
    const neighbour = { x: (UNDER.x - was.x) / was.scale, y: (UNDER.y - was.y) / was.scale };
    expect(isUnder(was, neighbour)).toBe(true);

    const made = withNeighbour([neighbour], [TAB]);
    zoom(made);
    expect(made.view().scale).toBeCloseTo(was.scale);
    expect(isUnder(made.view(), neighbour)).toBe(false);
  });

  it("leaves the whole map and a drag as they are", () => {
    const plain = withNeighbour([], []);
    const whole = plain.view();
    const neighbour = { x: (UNDER.x - whole.x) / whole.scale, y: (UNDER.y - whole.y) / whole.scale };
    const made = withNeighbour([neighbour], [TAB]);
    made.control.whole();
    expect(made.view()).toEqual(whole);
    for (const one of [plain, made]) {
      one.control.show(LOW, "all");
      one.pointer("pointerdown", 1, 200, 300);
      one.pointer("pointermove", 1, 260, 340);
      one.pointer("pointerup", 1, 260, 340);
    }
    expect(made.view()).toEqual(plain.view());
  });
});
