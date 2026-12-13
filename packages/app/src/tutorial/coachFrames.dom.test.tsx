// @vitest-environment happy-dom
// While the map is dragged the coach does not search for a spot every frame (audit F5): layoutCoach calls the placement
// search once, keeps the spot while the glowing country moves, and searches again when it has held still.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { layoutCoach } from "./coachLayout.ts";
import { SETTLE_MS } from "./coachSettle.ts";

const searches = vi.hoisted(() => ({ count: 0 }));
vi.mock("./coachAvoid.ts", () => ({
  placeClear: () => {
    searches.count += 1;
    return { left: 10, top: 70, height: 100, beside: false };
  },
}));

const glow = { left: 300, top: 150, width: 40, height: 30 };

beforeEach(() => {
  searches.count = 0;
  glow.left = 300;
  document.body.innerHTML =
    '<main><div class="dm-marker" data-pick="glow"></div><div id="panel"><div></div></div><div id="ring"></div></main>';
  Object.defineProperty(document.documentElement, "clientWidth", { value: 844, configurable: true });
  Object.defineProperty(document.documentElement, "clientHeight", { value: 390, configurable: true });
  const marker = document.querySelector(".dm-marker")!;
  marker.getBoundingClientRect = () => new DOMRect(glow.left, glow.top, glow.width, glow.height);
});

const run = (now: number) =>
  layoutCoach(document.getElementById("panel")!, document.getElementById("ring")!, null, now);

describe("coach layout on moving frames", () => {
  it("searches once for a drag of 60 frames, and again only after the map holds still", () => {
    run(0);
    for (let i = 1; i <= 60; i++) {
      glow.left += 5;
      run(i * 16);
    }
    expect(searches.count).toBe(1);
    run(60 * 16 + SETTLE_MS);
    expect(searches.count).toBe(2);
    run(60 * 16 + SETTLE_MS + 16);
    expect(searches.count).toBe(2);
  });

  it("places at once when a glowing country moves onto the kept spot", () => {
    glow.left = 600;
    run(0);
    glow.left = 100;
    run(16);
    expect(searches.count).toBe(2);
  });

  it("runs a search at most once every settle time while a drag lies over the kept spot", () => {
    run(0);
    // The country moves along the panel's own area for 60 frames, so the kept spot stays covered throughout.
    for (let i = 1; i <= 60; i++) {
      glow.left = 100 + (i % 2) * 5;
      run(i * 16);
    }
    expect(searches.count).toBeLessThanOrEqual(1 + Math.ceil((60 * 16) / SETTLE_MS));
  });
});
