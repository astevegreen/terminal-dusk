// @vitest-environment happy-dom
// The room the zoom keeps clear at the top of the map (#972): the region header's bottom, and, below it, the move's
// notes (summary line and chips), which stand under the header when zoomed in.
import { describe, expect, it } from "vitest";
import { headerRoom, notesWidth } from "./RegionHeader.tsx";

const rect = (top: number, bottom: number): DOMRect => ({ top, bottom }) as DOMRect;

/** A header whose arrows reach to y 54, over a map area from y 10; notes of `notesHeight` px (none for null) whose row
 *  starts at y 20, with a 4 px margin, moved down by whatever `--map-view-head` says. */
function build(notesHeight: number | null) {
  document.body.innerHTML = `<div class="game"><div class="area"></div><nav class="header"><button></button></nav>${
    notesHeight === null ? "" : '<div class="move-notes"></div>'
  }</div>`;
  const game = document.querySelector<HTMLElement>(".game")!;
  const area = game.querySelector<HTMLElement>(".area")!;
  const header = game.querySelector<HTMLElement>(".header")!;
  area.getBoundingClientRect = () => rect(10, 400);
  header.getBoundingClientRect = () => rect(10, 50);
  header.querySelector("button")!.getBoundingClientRect = () => rect(10, 54);
  const notes = game.querySelector<HTMLElement>(".move-notes");
  if (notes !== null) {
    notes.style.margin = "4px";
    Object.defineProperty(notes, "offsetHeight", { value: notesHeight, configurable: true });
    Object.defineProperty(notes, "offsetParent", { value: game });
    // Its row starts at y 20, so its top is 20 plus its margin.
    notes.getBoundingClientRect = () => rect(20 + Number.parseFloat(notes.style.marginTop), 0);
  }
  return { game, area, header, notes };
}

describe("headerRoom", () => {
  it("is the header and its arrows, with a little space, when there are no notes", () => {
    const { area, header } = build(null);
    expect(headerRoom(header, area)).toBe(46);
  });

  it("reaches the bottom of the move's notes, which the header's bottom moves down below it", () => {
    const { area, header, game } = build(60);
    // The arrows end at y 54, the notes' row starts at 20: they move down 34, then 4 of margin on each side.
    expect(headerRoom(header, area)).toBe(20 + 34 + 4 + 60 + 4 - 10);
    expect(game.style.getPropertyValue("--map-view-head")).toBe("34px");
  });

  it("follows the notes when they change size", () => {
    const { area, header, notes } = build(30);
    expect(headerRoom(header, area)).toBe(20 + 34 + 4 + 30 + 4 - 10);
    Object.defineProperty(notes, "offsetHeight", { value: 90, configurable: true });
    expect(headerRoom(header, area)).toBe(20 + 34 + 4 + 90 + 4 - 10);
  });

  it("keeps no room for notes in a row of their own above the map, as in a phone's list view", () => {
    const { area, header, game, notes } = build(60);
    notes!.getBoundingClientRect = () => rect(0, 9);
    expect(headerRoom(header, area)).toBe(46);
    expect(game.style.getPropertyValue("--map-view-head")).toBe("");
    expect(notesWidth(area)).toBe(0);
  });

  it("keeps no room for notes in the strip at the map's left, as on a phone", () => {
    const { area, header, game, notes } = build(60);
    area.getBoundingClientRect = () => ({ top: 10, bottom: 400, left: 100, right: 844 }) as DOMRect;
    notes!.getBoundingClientRect = () => ({ top: 110, bottom: 170, left: 2, right: 98 }) as DOMRect;
    expect(headerRoom(header, area)).toBe(46);
    expect(game.style.getPropertyValue("--map-view-head")).toBe("");
    expect(notesWidth(area)).toBe(0);
  });

  it("leaves the notes out when asked for the header alone", () => {
    const { area, header } = build(60);
    expect(headerRoom(header, area, false)).toBe(46);
  });
});
