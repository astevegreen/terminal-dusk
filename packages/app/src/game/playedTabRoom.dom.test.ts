// @vitest-environment happy-dom
// The room the zoomed map keeps above the card in play's folded tab grows with the screen's scale (--ui-px), as the
// details box's gap does (detailsPlace.ts), so the tab's clearance grows with the furniture on a big screen.
import { afterEach, describe, expect, it } from "vitest";
import { playedTabRoom } from "./playedCard.tsx";

/** A game with a map area whose bottom is at 400 and a tab whose top is at `tabTop`, at `uiPx` (none: unset). */
function mapArea(tabTop: number | null, uiPx?: number): HTMLElement {
  const game = document.createElement("div");
  game.className = "game";
  const area = document.createElement("div");
  if (uiPx !== undefined) area.style.setProperty("--ui-px", `${uiPx}px`);
  area.getBoundingClientRect = () => new DOMRect(0, 0, 800, 400);
  game.append(area);
  if (tabTop !== null) {
    const tab = document.createElement("div");
    tab.className = "game-played-tab";
    tab.getBoundingClientRect = () => new DOMRect(8, tabTop, 200, 48);
    game.append(tab);
  }
  document.body.append(game);
  return area;
}

afterEach(() => document.body.replaceChildren());

describe("playedTabRoom", () => {
  it("is the part of the map the tab covers plus 8 px at 1280x800", () => {
    expect(playedTabRoom(mapArea(380))).toBe(28);
    expect(playedTabRoom(mapArea(380, 1))).toBe(28);
  });

  it("grows its 8 px with --ui-px on a big screen", () => {
    expect(playedTabRoom(mapArea(380, 2))).toBe(36);
  });

  it("is nothing when no tab shows or the tab is below the map", () => {
    expect(playedTabRoom(mapArea(null, 2))).toBe(0);
    expect(playedTabRoom(mapArea(410, 2))).toBe(0);
  });
});
