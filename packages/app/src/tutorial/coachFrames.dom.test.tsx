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

  it("runs no search for 60 moving frames with a glowing country on the kept spot, and one after it settles", () => {
    run(0);
    for (let i = 1; i <= 60; i++) {
      glow.left = 100 + (i % 2) * 5;
      run(i * 16);
    }
    expect(searches.count).toBe(1);
    run(60 * 16 + SETTLE_MS);
    expect(searches.count).toBe(2);
  });

  it("moves the panel off a glowing country that moves onto it, without a search", () => {
    run(0);
    glow.left = 100;
    run(16);
    const panel = document.getElementById("panel")!;
    const top = Number.parseFloat(panel.style.top);
    expect(searches.count).toBe(1);
    // The kept spot (top 70, 100 high) lay over the country at y 150-180; the panel has gone to a corner clear of it.
    expect(top + 100 <= 150 || top >= 180).toBe(true);
  });

  it("moves the panel off an open card that is dragged onto the kept spot, without a search", () => {
    const card = document.createElement("div");
    card.className = "game-card-shown";
    let rect = new DOMRect(600, 250, 200, 100);
    card.getBoundingClientRect = () => rect;
    document.querySelector("main")!.append(card);
    run(0);
    rect = new DOMRect(10, 70, 300, 100);
    run(16);
    const panel = document.getElementById("panel")!;
    expect(searches.count).toBe(1);
    const left = Number.parseFloat(panel.style.left);
    const top = Number.parseFloat(panel.style.top);
    const apart = left + 300 <= 10 || left >= 310 || top + 100 <= 70 || top >= 170;
    expect(apart).toBe(true);
  });

  it("places at once when a glowing country appears, as a new step does", () => {
    run(0);
    document.querySelector("main")!.append(Object.assign(document.createElement("div"), { className: "dm-marker" }));
    const second = document.querySelectorAll(".dm-marker")[1] as HTMLElement;
    second.dataset.pick = "glow";
    second.getBoundingClientRect = () => new DOMRect(50, 100, 40, 30);
    run(16);
    expect(searches.count).toBe(2);
  });
});
