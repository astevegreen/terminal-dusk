// Plaques or badges (#772): the pure rule on screen positions, then the four cases the issue names with today's
// six-region map, and the nearer-centre rule for badges whose 44 px tap targets overlap.
import { describe, expect, it } from "vitest";
import { clampView, fitTransform, frameExtent } from "./fitTransform.ts";
import type { View } from "./fitTransform.ts";
import { markerExtent } from "./layout.ts";
import type { Rect, Size } from "./layout.ts";
import {
  PLAQUE,
  PLAQUE_LARGE,
  TAP,
  boxGrowth,
  framePad,
  markerForm,
  nearestTarget,
  onScreen,
  regionsTappable,
} from "./markerForm.ts";
import type { MarkerForm } from "./markerForm.ts";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";

const layout = SIX_REGION_LAYOUT;
const content: Size = layout.size;

/** The form for every country of the six-region map in `view`, on a map area of `screen`. */
function formIn(view: View, screen: Size, plaque: Size): MarkerForm {
  return markerForm(
    Object.values(layout.countries).map((p) => onScreen(view, p)),
    plaque,
    screen,
  );
}

const whole = (screen: Size, plaque: Size): View =>
  clampView(frameExtent(markerExtent(layout), screen, framePad(plaque)), { content, viewport: screen });
const region = (rect: Rect, screen: Size): View => clampView(fitTransform(rect, screen), { content, viewport: screen });

describe("markerForm", () => {
  const screen = { w: 400, h: 300 };
  it("shows plaques when no two plaques on screen overlap", () => {
    expect(
      markerForm(
        [
          { x: 100, y: 100 },
          { x: 161, y: 100 },
          { x: 100, y: 145 },
        ],
        PLAQUE,
        screen,
      ),
    ).toBe("plaque");
  });
  it("shows badges as soon as two plaques would overlap", () => {
    expect(
      markerForm(
        [
          { x: 100, y: 100 },
          { x: 159, y: 100 },
        ],
        PLAQUE,
        screen,
      ),
    ).toBe("badge");
    expect(
      markerForm(
        [
          { x: 100, y: 100 },
          { x: 100, y: 143 },
        ],
        PLAQUE,
        screen,
      ),
    ).toBe("badge");
  });
  it("leaves out plaques wholly off the map area", () => {
    expect(
      markerForm(
        [
          { x: 100, y: 100 },
          { x: -40, y: 100 },
          { x: -40, y: 110 },
        ],
        PLAQUE,
        screen,
      ),
    ).toBe("plaque");
    expect(
      markerForm(
        [
          { x: 10, y: 100 },
          { x: -20, y: 100 },
        ],
        PLAQUE,
        screen,
      ),
    ).toBe("badge");
  });
  it("shows plaques with no country on screen or one", () => {
    expect(markerForm([], PLAQUE, screen)).toBe("plaque");
    expect(markerForm([{ x: 1, y: 1 }], PLAQUE, screen)).toBe("plaque");
  });
});

describe("the four cases with today's map", () => {
  // The map areas measured in the running app, and the whole screen the map is moving to fill.
  const desktops: Size[] = [
    { w: 1280, h: 580 },
    { w: 1280, h: 800 },
  ];
  const phones: Size[] = [
    { w: 744, h: 238 },
    { w: 844, h: 390 },
  ];

  it.each(desktops)("1280x800, whole map: plaques (map area %o)", (screen) => {
    expect(formIn(whole(screen, PLAQUE_LARGE), screen, PLAQUE_LARGE)).toBe("plaque");
  });
  it.each(phones)("844x390, whole map: badges (map area %o)", (screen) => {
    expect(formIn(whole(screen, PLAQUE), screen, PLAQUE)).toBe("badge");
  });
  it.each(phones)("844x390, Europe zoomed in: plaques (map area %o)", (screen) => {
    expect(formIn(region(layout.regions["europe"]!, screen), screen, PLAQUE)).toBe("plaque");
  });
  it.each(phones)("844x390, East and South Asia and the Americas zoomed in: badges (map area %o)", (screen) => {
    expect(formIn(region(layout.regions["east-south-asia"]!, screen), screen, PLAQUE)).toBe("badge");
    expect(formIn(region(layout.regions["americas"]!, screen), screen, PLAQUE)).toBe("badge");
  });
});

describe("boxes drawn larger where there is room (owner, 24 Dec 2026)", () => {
  const area = { x: 0, y: 0, w: 1000, h: 600 };
  const size = { w: 60, h: 40 };
  const pair = (dx: number, dy: number) => [
    { x: 400, y: 300 },
    { x: 400 + dx, y: 300 + dy },
  ];

  it("grows by a half, or by a quarter, as far as the closest pair leaves room for a ring between them", () => {
    expect(boxGrowth(pair(98, 0), size, area)).toBe(1.5);
    expect(boxGrowth(pair(97, 0), size, area)).toBe(1.25);
    expect(boxGrowth(pair(82, 0), size, area)).toBe(1);
    expect(boxGrowth(pair(0, 68), size, area)).toBe(1.5);
  });
  it("never cuts a box at the map's edge that was whole there, and leaves out one already cut", () => {
    expect(boxGrowth([{ x: 40, y: 300 }], size, area)).toBe(1.25);
    expect(boxGrowth([{ x: 31, y: 300 }], size, area)).toBe(1);
    expect(boxGrowth([{ x: 20, y: 300 }], size, area)).toBe(1.5);
  });
  it("leaves the whole map at 1280x800 as it is: Europe has no room", () => {
    const screen = { w: 1280, h: 580 };
    const view = whole(screen, PLAQUE_LARGE);
    const centres = Object.values(layout.countries).map((p) => onScreen(view, p));
    expect(boxGrowth(centres, PLAQUE_LARGE, { x: 0, y: 0, ...screen })).toBe(1);
  });
});

describe("nearestTarget", () => {
  const badges = new Map([
    ["a", { x: 100, y: 100 }],
    ["b", { x: 130, y: 100 }],
  ]);
  it("sends a tap where two targets overlap to the badge whose centre is nearer", () => {
    expect(nearestTarget(badges, { x: 112, y: 100 })).toBe("a");
    expect(nearestTarget(badges, { x: 118, y: 104 })).toBe("b");
  });
  it("sends a tap inside one target only to that badge, even off its drawn badge", () => {
    expect(nearestTarget(badges, { x: 80, y: 120 })).toBe("a");
    expect(nearestTarget(badges, { x: 151, y: 79 })).toBe("b");
  });
  it("sends a tap outside every target nowhere", () => {
    expect(nearestTarget(badges, { x: 77, y: 100 })).toBeUndefined();
    expect(nearestTarget(badges, { x: 100, y: 123 })).toBeUndefined();
  });
  it("breaks an exact tie to the first badge", () => {
    expect(nearestTarget(badges, { x: 115, y: 100 })).toBe("a");
  });
});

describe("regionsTappable", () => {
  const regions = Object.values(layout.regions);
  // The smallest side of any region: the Middle East and North Africa's 184-unit height.
  const cutoff = TAP / 184;
  it("is true at the phone's whole map (scale 0.288), when every region's name button is at least 44 px each way", () => {
    expect(regionsTappable(regions, 0.288)).toBe(true);
  });
  it("is true at exactly the scale where the smallest region's side is 44 px, and false just under it", () => {
    expect(regionsTappable(regions, cutoff)).toBe(true);
    expect(regionsTappable(regions, cutoff - 1e-6)).toBe(false);
  });
  it("is true with no regions", () => {
    expect(regionsTappable([], 0.01)).toBe(true);
  });
});
