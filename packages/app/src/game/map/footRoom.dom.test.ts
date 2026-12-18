// @vitest-environment happy-dom
// The room the zoom keeps clear at the map area's foot (#775, #1038), on a real `.game` tree: under the card in play's
// folded tab, and on a large screen under the lasting chips that stand above the tab in the map's bottom left corner.
import { afterEach, describe, expect, it } from "vitest";
import { footRoom } from "./footRoom.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

const rect = (top: number, bottom: number): DOMRect =>
  ({ left: 0, right: 100, top, bottom, width: 100, height: bottom - top }) as DOMRect;

type Parts = { map: [number, number]; tab?: [number, number]; chips?: [number, number]; shown?: boolean; px?: string };

/** A game with a map area, and as given a folded tab and a lasting dock, each at the (top, bottom) it is drawn at. */
function build({ map, tab, chips, shown = true, px }: Parts): HTMLElement {
  document.body.innerHTML = `<div class="game"><div class="dm-area"></div>${chips ? '<div class="lasting-dock"><span></span></div>' : ""}${tab ? '<button class="game-played-tab"></button>' : ""}</div>`;
  const area = document.querySelector<HTMLElement>(".dm-area")!;
  area.getBoundingClientRect = () => rect(...map);
  if (px) area.style.setProperty("--ui-px", px);
  const dock = document.querySelector<HTMLElement>(".lasting-dock");
  if (dock && chips) {
    dock.getBoundingClientRect = () => rect(...chips);
    Object.defineProperty(dock, "offsetParent", { value: shown ? document.body : null });
  }
  const tabEl = document.querySelector<HTMLElement>(".game-played-tab");
  if (tabEl && tab) tabEl.getBoundingClientRect = () => rect(...tab);
  return area;
}

describe("footRoom", () => {
  it("is 0 with neither a folded tab nor chips", () => {
    expect(footRoom(build({ map: [0, 400] }))).toBe(0);
  });

  it("is the tab's cover and a little space with only the folded tab", () => {
    const room = footRoom(build({ map: [0, 400], tab: [350, 400] }));
    expect(room).toBeGreaterThan(50);
    expect(room).toBeLessThan(50 + 30);
  });

  it("is the chips' cover and room above them (30 px, times --ui-px) when they stand in the map's corner", () => {
    expect(footRoom(build({ map: [0, 400], chips: [340, 380], px: "1" }))).toBe(60 + 30);
    expect(footRoom(build({ map: [0, 400], chips: [340, 380], px: "2" }))).toBe(60 + 60);
  });

  it("is the larger of the tab's room and the chips' room, so the chips above the tab leave the tab's room under them", () => {
    const tabOnly = footRoom(build({ map: [0, 400], tab: [350, 400] }));
    const both = footRoom(build({ map: [0, 400], tab: [350, 400], chips: [310, 346], px: "1" }));
    expect(both).toBe(Math.max(tabOnly, 90 + 30));
    expect(both).toBeGreaterThan(tabOnly);
  });

  it("ignores chips in a row above the map (a phone), which lie outside it", () => {
    expect(footRoom(build({ map: [40, 400], chips: [4, 36] }))).toBe(0);
    const tabOnly = footRoom(build({ map: [40, 400], tab: [350, 400] }));
    expect(footRoom(build({ map: [40, 400], tab: [350, 400], chips: [4, 36] }))).toBe(tabOnly);
  });

  it("ignores a lasting dock that is not drawn", () => {
    expect(footRoom(build({ map: [0, 400], chips: [340, 380], shown: false }))).toBe(0);
  });

  it("ignores chips drawn below the map's foot", () => {
    expect(footRoom(build({ map: [0, 400], chips: [500, 540] }))).toBe(0);
  });
});
