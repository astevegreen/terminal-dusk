// @vitest-environment happy-dom
// The plaque covers on a real `.game` tree (#1034): the replay screen's step controls put a zoomed-in plaque aside like
// the strips do, and a strip that appears after the watching started is watched for size changes from then on.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COVER_SETTLE_MS, markCovered, unlistenedStrips, watchCovers } from "./coverPlaques.ts";

const observed: Element[] = [];
const unobserved: Element[] = [];
class FakeResizeObserver {
  observe(el: Element): void {
    observed.push(el);
  }
  unobserve(el: Element): void {
    unobserved.push(el);
  }
  disconnect(): void {}
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  observed.length = 0;
  unobserved.length = 0;
  document.body.innerHTML = "";
});

const rect = (left: number, top: number, right: number, bottom: number): DOMRect =>
  ({ left, top, right, bottom, width: right - left, height: bottom - top }) as DOMRect;

/** A game with a map area, one marker with a plaque at (10..50, 10..30), and an optional bottom edge. */
function build(bottom = "") {
  document.body.innerHTML = `<div class="game"><div class="dm"><div class="dm-area"><div class="dm-world" data-whole="false"><span class="dm-marker"><span class="dm-plaque"></span></span></div></div></div>${bottom}</div>`;
  const area = document.querySelector<HTMLElement>(".dm-area")!;
  const wrapper = document.querySelector<HTMLElement>(".dm-world")!;
  wrapper.querySelector(".dm-plaque")!.getBoundingClientRect = () => rect(10, 10, 50, 30);
  return { area, wrapper, marker: wrapper.querySelector<HTMLElement>(".dm-marker")! };
}

describe("the replay screen's step controls as a cover", () => {
  it("puts aside a plaque that lies under them", () => {
    const { area, wrapper, marker } = build('<div class="game-bottom"><nav class="replay-controls"></nav></div>');
    document.querySelector(".replay-controls")!.getBoundingClientRect = () => rect(0, 20, 100, 40);
    markCovered(area, wrapper);
    expect(marker.dataset["covered"]).toBe("true");
  });

  it("leaves a plaque clear of them showing", () => {
    const { area, wrapper, marker } = build('<div class="game-bottom"><nav class="replay-controls"></nav></div>');
    document.querySelector(".replay-controls")!.getBoundingClientRect = () => rect(0, 60, 100, 80);
    markCovered(area, wrapper);
    expect(marker.dataset["covered"]).toBeUndefined();
  });
});

describe("watching strips that appear later", () => {
  it("watches the size of a strip added after the watching started", async () => {
    const { area, wrapper } = build();
    const stop = watchCovers(area, wrapper);
    const strip = document.createElement("div");
    strip.className = "game-strip";
    document.querySelector(".game")!.append(strip);
    await Promise.resolve();
    expect(observed).toContain(strip);
    stop();
  });

  it("watches the replay controls when they come in with the bottom edge, and checks the plaques again", async () => {
    const { area, wrapper, marker } = build();
    const stop = watchCovers(area, wrapper);
    vi.advanceTimersByTime(COVER_SETTLE_MS);
    document.body
      .querySelector(".game")!
      .insertAdjacentHTML("beforeend", '<div class="game-bottom"><nav class="replay-controls"></nav></div>');
    const controls = document.querySelector<HTMLElement>(".replay-controls")!;
    controls.getBoundingClientRect = () => rect(0, 20, 100, 40);
    await Promise.resolve();
    expect(observed).toContain(controls);
    vi.advanceTimersByTime(COVER_SETTLE_MS);
    expect(marker.dataset["covered"]).toBe("true");
    stop();
  });

  it("watches a strip once, however often the game changes", async () => {
    const { area, wrapper } = build('<div class="game-strip"></div>');
    const stop = watchCovers(area, wrapper);
    const strip = document.querySelector(".game-strip")!;
    document.querySelector(".game")!.append(document.createElement("span"));
    await Promise.resolve();
    document.querySelector(".game")!.append(document.createElement("span"));
    await Promise.resolve();
    expect(observed.filter((el) => el === strip)).toHaveLength(1);
    stop();
  });
});

describe("the row of lasting chips in its dock, which keeps its size (#1106)", () => {
  it("watches the row that comes into the dock, and puts aside a plaque under the row, not one under the empty dock", async () => {
    const { area, wrapper, marker } = build('<div class="lasting-dock"></div>');
    const dock = document.querySelector<HTMLElement>(".lasting-dock")!;
    dock.getBoundingClientRect = () => rect(0, 10, 400, 30);
    const stop = watchCovers(area, wrapper);
    vi.advanceTimersByTime(COVER_SETTLE_MS);
    expect(marker.dataset["covered"]).toBeUndefined();
    const row = document.createElement("ul");
    row.getBoundingClientRect = () => rect(0, 10, 40, 30);
    dock.append(row);
    await Promise.resolve();
    expect(observed).toContain(row);
    vi.advanceTimersByTime(COVER_SETTLE_MS);
    expect(marker.dataset["covered"]).toBe("true");
    stop();
  });
});

describe("strips that leave the page", () => {
  it("stops watching a strip once it is removed, and checks the plaques again", async () => {
    const { area, wrapper, marker } = build('<div class="game-bottom"><nav class="replay-controls"></nav></div>');
    const controls = document.querySelector<HTMLElement>(".replay-controls")!;
    controls.getBoundingClientRect = () => rect(0, 20, 100, 40);
    const stop = watchCovers(area, wrapper);
    vi.advanceTimersByTime(COVER_SETTLE_MS);
    expect(marker.dataset["covered"]).toBe("true");
    document.querySelector(".game-bottom")!.remove();
    await Promise.resolve();
    expect(unobserved).toContain(controls);
    vi.advanceTimersByTime(COVER_SETTLE_MS);
    expect(marker.dataset["covered"]).toBeUndefined();
    stop();
  });
});

describe("what the watching listens to", () => {
  it("ignores changes deep inside the game that are not a strip's container, but sees a strip added in the bottom edge", async () => {
    const { area, wrapper } = build('<div class="game-bottom"></div><div class="elsewhere"></div>');
    const stop = watchCovers(area, wrapper);
    const strip = document.createElement("div");
    strip.className = "game-strip";
    document.querySelector(".elsewhere")!.append(strip);
    await Promise.resolve();
    expect(observed).not.toContain(strip);
    const late = document.createElement("div");
    late.className = "game-strip";
    document.querySelector(".game-bottom")!.append(late);
    await Promise.resolve();
    expect(observed).toContain(late);
    stop();
  });
});

describe("strips in a container the watching does not listen to", () => {
  it("names a watched strip drawn inside a wrapper, and none for strips in the game, its top, bottom and map boxes", () => {
    build('<div class="game-top"></div><div class="game-bottom"><div class="game-strip"></div></div>');
    const game = document.querySelector(".game")!;
    expect(unlistenedStrips(game)).toEqual([]);
    const wrapper = document.createElement("div");
    wrapper.className = "new-wrapper";
    const late = document.createElement("div");
    late.className = "replay-controls";
    wrapper.append(late);
    game.append(wrapper);
    expect(unlistenedStrips(game)).toEqual([late]);
  });
});
