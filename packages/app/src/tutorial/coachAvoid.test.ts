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
    const place = placeClear(input, { spare: [glow] });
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
    const place = placeClear(input, { spare: [glow] });
    const panel = panelOf(input, place);
    expect(overlaps(panel, target)).toBe(false);
    for (const g of glow) expect(holds(panel, g)).toBe(false);
    expect(place.beside).toBe(true);
  });

  it("keeps clear of chips and a banner in the corner, so nothing lies over its words", () => {
    const chips = [box(640, 72, 196, 40), box(640, 116, 196, 40)];
    const input = phone({});
    const panel = panelOf(input, placeClear(input, { spare: [chips] }));
    for (const chip of chips) expect(overlaps(panel, chip)).toBe(false);
  });

  it("gives up the whole boxes before the centres: a panel may touch a glowing country's edge", () => {
    // Glowing countries all over the middle: only their centres are kept clear when the boxes leave no room.
    const row = Array.from({ length: 14 }, (_, i) => box(8 + i * 60, 150, 56, 44));
    const input = phone({});
    const panel = panelOf(
      input,
      placeClear(input, { spare: [row, row.map((b) => box(centre(b).x - 3, centre(b).y - 3, 6, 6))] }),
    );
    for (const g of row) expect(holds(panel, g)).toBe(false);
  });

  it("shows its whole text a little further off rather than three lines right beside the piece (playtest round 3)", () => {
    // Beside Mexico only a strip 132 px tall is free; the whole panel fits in the middle of the screen.
    const target = box(150, 170, 56, 44);
    const near = [box(4, 70, 100, 110), box(210, 240, 100, 94), box(210, 70, 100, 30)];
    const input = phone({ target, height: 220 });
    const place = placeClear(input, { spare: [near] });
    expect(place.height).toBe(220);
    for (const other of [...near, target]) expect(overlaps(panelOf(input, place), other)).toBe(false);
  });

  it("lies over a glowing country's edge rather than cut its text to a strip (playtest round 3)", () => {
    // Between the whole boxes only a strip 130 px tall is free; between their middles the whole panel fits.
    const row = Array.from({ length: 13 }, (_, i) => box(8 + i * 64, 204, 60, 60));
    const middles = row.map((b) => box(centre(b).x - 6, centre(b).y + 18, 12, 12));
    const input = phone({ height: 175 });
    const place = placeClear(input, { spare: [row, middles] });
    expect(place.height).toBe(175);
    for (const m of middles) expect(overlaps(panelOf(input, place), m)).toBe(false);
  });

  it("of the free places near its piece, takes one over fewer countries (playtest round 3)", () => {
    // The step is about the hand, so right above its middle would do, but five countries lie there.
    const hand = box(0, 338, 844, 52);
    const countries = Array.from({ length: 5 }, (_, i) => box(320 + i * 50, 200, 44, 36));
    const input = phone({ target: hand });
    const panel = panelOf(input, placeClear(input, { spare: [[]], countries }));
    expect(countries.filter((c) => overlaps(panel, c))).toEqual([]);
  });

  it("falls back to the plain place when nothing at all is free", () => {
    const everywhere = [box(0, 0, 844, 390)];
    const input = phone({});
    expect(placeClear(input, { spare: [everywhere] })).toEqual(placeClear(input, { spare: [] }));
  });
});

describe("an open card outranks the piece a step is about (#1106)", () => {
  // An open card on the left, and a piece that fills the column the card leaves free.
  const card = box(8, 150, 524, 184);
  const piece = box(540, 70, 300, 264);

  it("leaves the piece for the card, with no ring, when nothing beside the piece is clear of the card", () => {
    const input = phone({ target: piece, height: 140 });
    const glow = [box(600, 100, 40, 30)];
    const lists = { spare: [[...glow, card]], otherwise: [[card], []], withoutPiece: [[card]] };
    const place = placeClear(input, lists);
    expect(overlaps(panelOf(input, place), card)).toBe(false);
    expect(place.beside).toBe(false);
  });

  it("stays off the piece while some place clear of it is clear of the card too", () => {
    const input = phone({ target: box(150, 80, 56, 44), height: 140 });
    const lists = { spare: [[card]], withoutPiece: [[card]] };
    const place = placeClear(input, lists);
    expect(overlaps(panelOf(input, place), card)).toBe(false);
    expect(overlaps(panelOf(input, place), input.target!)).toBe(false);
  });
});
