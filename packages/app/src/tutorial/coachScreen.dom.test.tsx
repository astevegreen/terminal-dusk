// @vitest-environment happy-dom
// What makes the coach search at once and what does not (audit F5). A change to the panel's size, the bars, what keeps
// out or the screen is a new screen and is placed at once; a pan or zoom, even one that takes a glowing country or the
// piece across the edge of the clear area, is not, and runs no search until the map has held still.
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

type Rect = [left: number, top: number, width: number, height: number];
const rects = new Map<string, Rect>();
const screen = { width: 844, height: 390 };
const panelHeight = { value: 100 };

/** Adds an element of `className` to the page whose box is whatever `rects` holds for `key` now. */
function add(key: string, className: string, attrs: Record<string, string> = {}): void {
  const element = document.createElement("div");
  element.className = className;
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  element.getBoundingClientRect = () => new DOMRect(...rects.get(key)!);
  document.querySelector("main")!.append(element);
}

beforeEach(() => {
  searches.count = 0;
  rects.clear();
  Object.assign(screen, { width: 844, height: 390 });
  panelHeight.value = 100;
  document.body.innerHTML = '<main><div id="panel"><div></div></div><div id="ring"></div></main>';
  for (const [name, key] of [
    ["clientWidth", "width"],
    ["clientHeight", "height"],
  ] as const) {
    Object.defineProperty(document.documentElement, name, { configurable: true, get: () => screen[key] });
  }
  Object.defineProperty(document.getElementById("panel")!, "offsetHeight", { get: () => panelHeight.value });
  rects.set("glow", [500, 150, 40, 30]);
  rects.set("piece", [600, 200, 56, 44]);
  add("glow", "dm-marker", { "data-pick": "glow" });
  add("piece", "dm-marker", { "data-country": "mexico" });
});

const run = (now: number) =>
  layoutCoach(document.getElementById("panel")!, document.getElementById("ring")!, { country: "mexico" }, now);

it("measures the whole panel as the tab unfolds, still capped lower than its own buttons (playtest round 3)", () => {
  const panel = document.getElementById("panel")!;
  const size = (element: Element, sizes: Record<string, number>): void => {
    for (const [name, value] of Object.entries(sizes)) {
      Object.defineProperty(element, name, { configurable: true, get: () => value });
    }
  };
  // Capped at the tab's 46 px with its border: the words' padding and the buttons need 63, and stick out by 17.
  panelHeight.value = 46;
  size(panel, { clientHeight: 44, scrollHeight: 61 });
  size(panel.firstElementChild!, { clientHeight: 8, scrollHeight: 130 });
  run(0);
  // Uncapped, it is the same panel: 185 px, so nothing is placed again.
  panelHeight.value = 185;
  size(panel, { clientHeight: 183, scrollHeight: 183 });
  size(panel.firstElementChild!, { clientHeight: 130 });
  run(16);
  expect(searches.count).toBe(1);
});

describe("what is a new screen, placed at once", () => {
  it("is the panel's own size changing", () => {
    run(0);
    panelHeight.value = 160;
    run(16);
    expect(searches.count).toBe(2);
  });

  it.each([
    ["game-top", [0, 0, 844, 44], [0, 0, 844, 60]],
    ["game-prompt", [280, 44, 280, 22], [280, 44, 280, 40]],
    ["game-bottom", [0, 338, 844, 52], [0, 320, 844, 70]],
    ["game-banner", [0, 300, 844, 30], [0, 280, 844, 50]],
    ["dm-tools", [4, 70, 140, 96], [4, 70, 140, 120]],
  ] as const)("is the %s changing its box", (name, before, after) => {
    rects.set(name, [...before]);
    add(name, name);
    run(0);
    rects.set(name, [...after]);
    run(16);
    expect(searches.count).toBe(2);
  });

  it("is the screen turning", () => {
    run(0);
    Object.assign(screen, { width: 390, height: 844 });
    run(16);
    expect(searches.count).toBe(2);
  });

  it("is the card in play folding to its tab (#1106)", () => {
    rects.set("card", [8, 150, 524, 184]);
    add("card", "game-lifted");
    run(0);
    document.querySelector(".game-lifted")!.setAttribute("hidden", "");
    rects.set("tab", [8, 290, 190, 48]);
    add("tab", "game-played-tab");
    run(16);
    expect(searches.count).toBe(2);
  });
});

describe("what is a pan, placed only once the map holds still", () => {
  // Each sweep takes the box across the right edge of the clear area (x = 840) and back, a few px a frame. It is
  // outside the area for fewer frames than the settle time, so the map is never still.
  const sweep = (from: number, to: number, move: (x: number) => void): number => {
    let now = 0;
    const step = (x: number): void => {
      move(x);
      now += 16;
      run(now);
    };
    for (let round = 0; round < 6; round++) {
      for (let x = from; x <= to; x += 12) step(x);
      for (let x = to; x >= from; x -= 12) step(x);
    }
    return now;
  };

  it("is a glowing country crossing the edge of the clear area", () => {
    run(0);
    const end = sweep(792, 852, (x) => rects.set("glow", [x, 150, 40, 30]));
    expect(searches.count).toBe(1);
    run(end + SETTLE_MS);
    expect(searches.count).toBe(2);
  });

  it("is a country that neither glows nor was just acted in, for a step about none (playtest round 3)", () => {
    document.querySelector('[data-pick="glow"]')!.removeAttribute("data-pick");
    const hand = (now: number) =>
      layoutCoach(document.getElementById("panel")!, document.getElementById("ring")!, null, now);
    hand(0);
    rects.set("glow", [440, 150, 40, 30]);
    hand(16);
    expect(searches.count).toBe(1);
    hand(16 + SETTLE_MS);
    expect(searches.count).toBe(2);
    hand(32 + SETTLE_MS);
    expect(searches.count).toBe(2);
  });

  it("is the piece leaving the clear area, and coming back", () => {
    run(0);
    const end = sweep(768, 828, (x) => rects.set("piece", [x, 200, 56, 44]));
    expect(searches.count).toBe(1);
    run(end + SETTLE_MS);
    expect(searches.count).toBe(2);
  });
});

describe("the map's view: a jump is placed at once, a drag once it is let go", () => {
  // As mapControl.ts moves the drawing: `will-change` stays on while a hand moves it and comes off once it settles.
  const world = (): HTMLElement => {
    rects.set("world", [0, 0, 844, 390]);
    add("world", "dm-world");
    const element = document.querySelector<HTMLElement>(".dm-world")!;
    element.style.transform = "translate(0px, 0px) scale(1)";
    return element;
  };

  it("searches on the next frame when the map jumps to another view (#1106)", () => {
    const map = world();
    run(0);
    map.style.transform = "translate(-200px, 0px) scale(2)";
    rects.set("glow", [20, 90, 40, 30]);
    run(16);
    expect(searches.count).toBe(2);
    run(32);
    expect(searches.count).toBe(2);
  });

  it("runs no search on the frames of a drag, and one as soon as it is let go", () => {
    const map = world();
    run(0);
    map.style.willChange = "transform";
    for (let frame = 1; frame <= 60; frame++) {
      map.style.transform = `translate(${frame}px, 0px) scale(1)`;
      rects.set("glow", [500 + frame, 150, 40, 30]);
      run(frame * 16);
    }
    expect(searches.count).toBe(1);
    map.style.willChange = "";
    run(61 * 16);
    expect(searches.count).toBe(2);
  });

  it("does not search again when a touch leaves the view where it was", () => {
    const map = world();
    run(0);
    map.style.willChange = "transform";
    run(16);
    map.style.willChange = "";
    run(32);
    expect(searches.count).toBe(1);
  });
});
