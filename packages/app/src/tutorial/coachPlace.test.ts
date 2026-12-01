// Where the coach panel goes (#781; docs/design/screen-layout.md, "Tutorial coach"): beside the piece the step
// explains, wholly on screen and never over it; in its fixed place when the step is about no one piece, or when the
// panel is too tall to sit beside it. A phone held sideways (844x390): the status strip and thin banner end at 66,
// the hand strip starts at 338, so the clear area between them is 70 to 334.
import { describe, expect, it } from "vitest";
import { overlaps, placeCoach, type Box, type Placing } from "./coachPlace.ts";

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
const status = box(220, 0, 400, 44);
const banner = box(280, 44, 280, 22);
const hand = box(0, 338, 844, 52);
const log = box(752, 342, 44, 44);
const mexico = box(150, 170, 56, 44);

/** The panel's box as placed. */
function placed(input: Placing): Box {
  const { left, top, height } = placeCoach(input);
  return box(left, top, input.width, height);
}

const within = (inner: Box, outer: Box): boolean =>
  inner.left >= outer.left && inner.top >= outer.top && inner.right <= outer.right && inner.bottom <= outer.bottom;

describe("the coach panel beside the piece a step explains (#781)", () => {
  it.each([
    ["the status strip", status],
    ["the thin banner", banner],
    ["the hand strip", hand],
    ["the Log button", log],
    ["a country", mexico],
  ])("sits wholly in the clear area, beside %s and never over it", (_name, target) => {
    const input = phone({ target });
    expect(placeCoach(input).beside).toBe(true);
    const panel = placed(input);
    expect(within(panel, area)).toBe(true);
    expect(overlaps(panel, target)).toBe(false);
    const sharesRows = panel.top < target.bottom && panel.bottom > target.top;
    const sharesColumns = panel.left < target.right && panel.right > target.left;
    expect(sharesRows || sharesColumns, "it lines up with the piece on one side of it").toBe(true);
  });

  it("goes right of a country, level with it, when there is room", () => {
    const panel = placed(phone({ target: mexico }));
    expect(panel.left).toBe(mexico.right + 4);
    expect(panel.top + 90).toBe(mexico.top + 22);
  });

  it("goes left of a country near the right edge", () => {
    const target = box(760, 170, 56, 44);
    expect(placed(phone({ target })).right).toBe(target.left - 4);
  });

  it("goes below the status strip and above the hand strip", () => {
    expect(placed(phone({ target: status })).top).toBe(area.top);
    expect(placed(phone({ target: hand })).bottom).toBe(area.bottom);
  });

  it("keeps clear of the map tools and the region header", () => {
    const keepOut = [box(4, 70, 150, 100), box(300, 70, 240, 44)];
    for (const target of [status, hand, mexico]) {
      const panel = placed(phone({ target, keepOut }));
      for (const other of keepOut) expect(overlaps(panel, other)).toBe(false);
      expect(within(panel, area)).toBe(true);
    }
  });

  it("drops below the region header when that lies under the banner it explains", () => {
    // A phone's boxes: the map's tools at the top left, a wide region header right under the thin banner.
    const wide = box(184, 44, 476, 22);
    const keepOut = [box(4, 70, 92, 92), box(293, 67, 358, 42)];
    const input = phone({ area: { ...area, bottom: 284 }, keepOut, target: wide, height: 171 });
    expect(placeCoach(input)).toMatchObject({ beside: true, top: 113 });
    const panel = placed(input);
    for (const other of [...keepOut, wide]) expect(overlaps(panel, other)).toBe(false);
    expect(panel.left < wide.right && panel.right > wide.left).toBe(true);
  });

  it("scrolls under the header, beside its banner, when the phone's answer buttons leave too little room", () => {
    // Measured at 844x390 with the answer buttons up: the room ends at 284 and the step would take 213.
    const wide = box(184, 44, 476, 22);
    const keepOut = [box(4, 70, 92, 92), box(293, 67, 358, 42)];
    const input = phone({ area: { ...area, bottom: 284 }, keepOut, target: wide, height: 213 });
    expect(placeCoach(input)).toMatchObject({ beside: true, top: 113, height: 171 });
    const panel = placed({ ...input, height: 171 });
    for (const other of [...keepOut, wide]) expect(overlaps(panel, other)).toBe(false);
  });

  it("rises above a thing lying over the hand strip it explains", () => {
    const keepOut = [box(4, 290, 836, 30)];
    const input = phone({ keepOut, target: hand });
    expect(placeCoach(input)).toMatchObject({ beside: true });
    expect(placed(input).bottom).toBe(286);
  });

  it("caps a long step at the clear area's height, to scroll inside", () => {
    const input = phone({ target: hand, height: 600 });
    expect(placeCoach(input)).toMatchObject({ beside: true, height: area.bottom - area.top });
  });

  it("takes the fixed place when it is too tall to sit beside the piece", () => {
    // A country across the middle of a narrow screen: no room at either side, nor the height above or below it.
    const narrow = { ...area, right: 371 };
    const target = box(150, 180, 56, 44);
    const input = phone({ area: narrow, target, height: 220 });
    expect(placeCoach(input).beside).toBe(false);
    expect(within(placed(input), narrow)).toBe(true);
  });
});

describe("the coach panel's fixed place (#781)", () => {
  it("is at the top right of the clear area, for a step about no one piece", () => {
    expect(placeCoach(phone({}))).toEqual({ left: 540, top: 70, height: 180, beside: false });
  });

  it("is under a row of map tools across the top, and no taller than the room left", () => {
    const tools = box(4, 70, 836, 96);
    const found = placeCoach(phone({ keepOut: [tools], height: 400 }));
    expect(found).toEqual({ left: 540, top: tools.bottom + 4, height: area.bottom - tools.bottom - 4, beside: false });
  });

  it("stays left of the log pinned at the side", () => {
    const pinned = box(560, 70, 280, 264);
    expect(overlaps(placed(phone({ keepOut: [pinned] })), pinned)).toBe(false);
  });
});
