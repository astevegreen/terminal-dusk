// The sharper picture's maths (#878): the tiles cover the drawing exactly, nothing loads on the whole map, and a
// zoomed-in view holds only what is on the screen.
import { describe, expect, it } from "vitest";
import { densityOf, needsSharp, tileRects, tilesToHold, TILE_COLS, TILE_ROWS } from "./sharpTiles.ts";

describe("the sharp picture's tiles", () => {
  it("cover the drawing exactly, with no gap and no overlap", () => {
    const size = { w: 1960, h: 826 };
    const tiles = tileRects(size);
    expect(tiles).toHaveLength(TILE_COLS * TILE_ROWS);
    expect(tiles.map((t) => t.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(tiles.reduce((sum, t) => sum + t.w * t.h, 0)).toBe(size.w * size.h);
    const right = tiles.filter((t) => t.col === TILE_COLS - 1).map((t) => t.x + t.w);
    expect(right).toEqual([size.w, size.w]);
    expect(tiles.filter((t) => t.row === TILE_ROWS - 1).map((t) => t.y + t.h)).toEqual(Array(TILE_COLS).fill(size.h));
  });

  it("covers a size that does not divide evenly", () => {
    const tiles = tileRects({ w: 1001, h: 7 });
    expect(tiles.reduce((sum, t) => sum + t.w * t.h, 0)).toBe(7007);
  });
});

describe("when the sharper picture is wanted", () => {
  it("is not wanted on the whole map of any of the checked screens, and is once zoomed in", () => {
    // [screen width of the drawing in CSS px, device scale]; the whole map fits 1960 units.
    expect(needsSharp(densityOf(844 * 0.9, 1960, 3), 1960)).toBe(false);
    expect(needsSharp(densityOf(1280, 1960, 1), 1960)).toBe(false);
    expect(needsSharp(densityOf(1920, 1960, 1), 1960)).toBe(false);
    expect(needsSharp(densityOf(844 * 0.9 * 2, 1960, 3), 1960)).toBe(true);
    expect(needsSharp(densityOf(1280 * 4, 1960, 1), 1960)).toBe(true);
    expect(densityOf(10, 0, 3)).toBe(0);
  });

  it("holds nothing at the whole map, and no tile on a screen without a network", () => {
    const none = new Set<number>();
    expect(tilesToHold(none, new Set([1, 2]), false, true)).toBe(none);
    expect(tilesToHold(none, new Set([1, 2]), true, false)).toBe(none);
  });

  it("holds the tiles on the screen once zoomed in, keeps them when the view moves, and adds new ones", () => {
    const first = tilesToHold(new Set(), new Set([1, 2]), true, true);
    expect([...first].sort()).toEqual([1, 2]);
    expect(tilesToHold(first, new Set([2]), true, true)).toBe(first);
    expect(tilesToHold(first, new Set(), true, true)).toBe(first);
    expect([...tilesToHold(first, new Set([2, 5]), true, true)].sort()).toEqual([1, 2, 5]);
    // Zoomed back out: what is held stays held.
    expect(tilesToHold(first, new Set([6]), false, true)).toBe(first);
  });
});
