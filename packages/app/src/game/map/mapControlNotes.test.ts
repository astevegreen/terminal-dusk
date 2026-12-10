// The move's notes (#972, #988) under the region header, with stand-in elements: `top()` reaches the notes' bottom,
// `frame()` keeps a region clear of them, and `notesBelow` hears where they stand until the player moves the map.
import { describe, expect, it } from "vitest";
import { mapOn } from "../../test/fakeElement.ts";
import { underNotes } from "./regionBeside.ts";
import type { MapFrame } from "./mapControl.ts";
import { framePad, PLAQUE } from "./markerForm.ts";

const content = { w: 1000, h: 560 };
const SIZE: [number, number] = [500, 400];
/** The header covers 46 px; with the notes standing below it, 120 px; the notes are 150 px wide at the right. */
const BARE = 46;
const WITH_NOTES = 120;
const NOTES_W = 150;
const WEST = { x: 120, y: 100, w: 200, h: 300 };
const EAST = { x: 620, y: 100, w: 200, h: 300 };

function setUp(notes = true) {
  const heard: boolean[] = [];
  const frame: MapFrame = {
    extent: { x: 100, y: 100, w: 800, h: 360 },
    countries: [],
    regions: [
      { id: "west", x: 0, y: 0, w: 500, h: 560 },
      { id: "east", x: 500, y: 0, w: 500, h: 560 },
    ],
    headerRoom: (withNotes = true) => (withNotes && notes ? WITH_NOTES : BARE),
    notesWidth: () => (notes ? NOTES_W : 0),
    notesBelow: (below) => heard.push(below),
  };
  return { ...mapOn(content, { current: null }, SIZE, frame), heard };
}

const rooms = { room: WITH_NOTES, bare: BARE, notes: NOTES_W };
const pad = framePad(PLAQUE);

describe("the room the notes take at the top of the map", () => {
  it("is what top() reports zoomed in, including the notes, and 0 on the whole map", () => {
    const { control } = setUp();
    expect(control.top()).toBe(0);
    control.show(WEST, "west");
    expect(control.top()).toBe(WITH_NOTES);
  });

  it("is only the header's when no notes show", () => {
    const { control } = setUp(false);
    control.show(WEST, "west");
    expect(control.top()).toBe(BARE);
  });
});

describe("framing a region with the notes showing", () => {
  it("puts a region at the left below the notes, and tells they stand below", () => {
    const { control, view, heard } = setUp();
    expect(control.frame(WEST, "west")).toBe(true);
    expect(WEST.y * view().scale + view().y).toBeGreaterThanOrEqual(WITH_NOTES + pad.h - 0.001);
    expect(heard.at(-1)).toBe(true);
  });

  it("tells where the notes stand from whether the framed region reaches under them", () => {
    const { control, view, heard } = setUp();
    expect(control.frame(EAST, "east")).toBe(true);
    const size = { w: SIZE[0], h: SIZE[1] };
    expect(heard.at(-1)).toBe(!underNotes(EAST, view(), size, rooms));
  });

  it("keeps a region clear of the notes when it can: below them, or left of them", () => {
    const { control, view } = setUp();
    control.frame(EAST, "east");
    const v = view();
    const reachesRight = v.x + (EAST.x + EAST.w) * v.scale > SIZE[0] - NOTES_W;
    const bottomOfNotes = EAST.y * v.scale + v.y >= WITH_NOTES;
    expect(!reachesRight || bottomOfNotes).toBe(true);
  });
});

describe("the notes' place once the player moves the map (#988)", () => {
  it("stands below again after a wheel turn moves the region from under them", () => {
    const { control, heard, viewport } = setUp();
    control.show(EAST, "east");
    heard.length = 0;
    viewport.fire("wheel", { deltaY: -100, deltaMode: 0, clientX: 110, clientY: 120 });
    expect(heard.at(-1)).toBe(true);
    expect(control.aimed()).toBeUndefined();
  });

  it("stands below again after a drag", () => {
    const { control, heard, pointer } = setUp();
    control.show(EAST, "east");
    heard.length = 0;
    pointer("pointerdown", 1, 100, 200);
    pointer("pointermove", 1, 400, 200);
    expect(heard.at(-1)).toBe(true);
    expect(control.aimed()).toBeUndefined();
  });

  it("stands below again after a reveal that moves the map", () => {
    const { control, heard } = setUp();
    control.show(EAST, "east");
    heard.length = 0;
    control.reveal({ x: 0, y: 0, w: 20, h: 20 });
    expect(heard.at(-1)).toBe(true);
    expect(control.aimed()).toBeUndefined();
  });

  it("says nothing more while the view has not been moved by the player", () => {
    const { control, heard } = setUp();
    control.show(EAST, "east");
    heard.length = 0;
    control.reveal(EAST);
    expect(heard).toEqual([]);
  });
});
