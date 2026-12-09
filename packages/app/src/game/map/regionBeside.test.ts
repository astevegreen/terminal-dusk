import { describe, expect, it } from "vitest";
import { regionBeside, underNotes, bestView } from "./regionBeside.ts";

const rooms = { room: 100, bare: 46, notes: 200 };
const size = { w: 800, h: 300 };
const pad = { w: 10, h: 10 };
const same = <T>(view: T): T => view;

describe("a region zoomed to with the move's notes at the top right (#972)", () => {
  it("is under the notes when it reaches their width and their height", () => {
    const view = { scale: 1, x: 0, y: 0 };
    expect(underNotes({ x: 700, y: 50, w: 50, h: 50 }, view, size, rooms)).toBe(true);
    expect(underNotes({ x: 100, y: 50, w: 50, h: 50 }, view, size, rooms)).toBe(false);
    expect(underNotes({ x: 700, y: 150, w: 50, h: 50 }, view, size, rooms)).toBe(false);
  });

  it("is never under notes that take no more room than the header", () => {
    const view = { scale: 1, x: 0, y: 0 };
    expect(underNotes({ x: 700, y: 50, w: 50, h: 50 }, view, size, { room: 46, bare: 46, notes: 200 })).toBe(false);
  });

  it("is framed below the header and left of the notes when it would lie under them", () => {
    const extent = { x: 700, y: 0, w: 60, h: 60 };
    const view = regionBeside(extent, size, rooms, pad, { least: 1, largest: 4 }, same);
    expect(view.x + (extent.x + extent.w) * view.scale).toBeLessThanOrEqual(size.w - rooms.notes + 1);
  });

  it("is framed below the notes as usual when it lies clear of them", () => {
    const extent = { x: 100, y: 0, w: 60, h: 60 };
    const view = regionBeside(extent, size, rooms, pad, { least: 1, largest: 4 }, same);
    expect(view.y).toBeGreaterThanOrEqual(rooms.room);
  });
});

describe("bestView", () => {
  const view = (scale: number): { scale: number; x: number; y: number } => ({ scale, x: 0, y: 0 });
  it("takes the first view past the whole map that is clear of the notes", () => {
    const views = [view(1), view(2), view(3)];
    expect(bestView(views, 1, (v) => v.scale >= 3)).toBe(views[2]);
  });
  it("skips views that do not zoom in, and falls back to the first that does when none is clear", () => {
    const views = [view(1), view(2), view(3)];
    expect(bestView(views, 1, () => false)).toBe(views[1]);
  });
  it("is undefined when no view zooms in", () => {
    expect(bestView([view(1)], 1, () => true)).toBeUndefined();
  });
});
