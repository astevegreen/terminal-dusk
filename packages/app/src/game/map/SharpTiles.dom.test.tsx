// @vitest-environment happy-dom
// The sharper picture's tiles (#878), mounted in a stand-in page (happy-dom) with stand-ins for the browser's
// observers: no tile asks for its file on the whole map, or off the screen, or without a network; once the map is
// shown larger than the first picture's pixels, the tiles on the screen do, and keep it when the map zooms out; never
// while the map moves, and never by a React render.
import { act, Profiler } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { settle, testScreen } from "../../test/screen.ts";
import { SharpTiles, SharpTilesWanted } from "./SharpTiles.tsx";
import { RETRY_DELAYS_MS } from "./sharpTiles.ts";

const tiles = Array.from({ length: 8 }, (_, i) => `tile-${i}.webp`);
const size = { w: 1960, h: 826 };

let drawnWidth = 0;
let seen: (entries: unknown[]) => void = () => {};
let imgs: Element[] = [];

class FakeIntersection {
  constructor(callback: (entries: unknown[]) => void) {
    seen = callback;
  }
  observe = (el: Element): void => {
    imgs.push(el);
  };
  disconnect = (): void => {};
}

describe("the sharp picture's tiles", () => {
  const { render } = testScreen();
  beforeEach(() => {
    imgs = [];
    drawnWidth = 800;
    vi.stubGlobal("IntersectionObserver", FakeIntersection);
    vi.stubGlobal("devicePixelRatio", 3);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ width: drawnWidth, height: 0, x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0 }) as DOMRect,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const srcs = (): (string | null)[] =>
    [...document.querySelectorAll("img.dm-sharp")].map((img) => img.getAttribute("src"));
  /**
   * The browser tells which tiles are on the screen, and the map's wrapper changes its style; `moving`: mid-gesture,
   * when mapControl.ts gives the wrapper will-change until the view settles.
   */
  const look = async (onScreen: number[], width: number, moving = false): Promise<void> => {
    drawnWidth = width;
    await act(async () => {
      seen(onScreen.map((i) => ({ target: imgs[i], isIntersecting: true })));
      const style = `${moving ? "will-change: transform; " : ""}transform: scale(${width})`;
      document.getElementById("world")?.setAttribute("style", style);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  };

  it("holds eight tiles, none with a file to load on the whole map, even with every tile on the screen", async () => {
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    expect(srcs()).toEqual(Array(8).fill(null));
    await look([0, 1, 2, 3, 4, 5, 6, 7], 800);
    expect(srcs()).toEqual(Array(8).fill(null));
  });

  it("loads only the tiles on the screen once zoomed in, and keeps them when the map zooms out again", async () => {
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    await look([1, 2], 3200);
    expect(srcs()).toEqual([null, "tile-1.webp", "tile-2.webp", null, null, null, null, null]);
    await look([], 800);
    expect(srcs()).toEqual([null, "tile-1.webp", "tile-2.webp", null, null, null, null, null]);
  });

  it("asks for nothing while the map moves, then sets the files once it settles, with no React render (#878)", async () => {
    let commits = 0;
    await render(
      <Profiler id="tiles" onRender={() => commits++}>
        <div id="world">
          <SharpTiles tiles={tiles} size={size} />
        </div>
      </Profiler>,
    );
    await settle();
    const before = commits;
    await look([1, 2], 3200, true);
    expect(srcs()).toEqual(Array(8).fill(null));
    await look([1, 2], 3200);
    expect(srcs()).toEqual([null, "tile-1.webp", "tile-2.webp", null, null, null, null, null]);
    expect(commits).toBe(before);
  });

  it("loads nothing without a network", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    await look([0, 1], 3200);
    expect(srcs()).toEqual(Array(8).fill(null));
  });

  // An empty tile, or one whose file failed, is drawn by some browsers as a missing picture's outline: lines across the
  // map at the tiles' edges (the owner's PC, 5 Dec 2026). So a tile is marked shown only once its file has loaded.
  it("marks a tile shown only once its file has loaded, never while empty or after a failed load", async () => {
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    const shown = (): boolean[] =>
      [...document.querySelectorAll("img.dm-sharp")].map((img) => img.hasAttribute("data-shown"));
    expect(shown()).toEqual(Array(8).fill(false));
    await look([1, 2], 3200);
    expect(shown()).toEqual(Array(8).fill(false));
    act(() => {
      imgs[1]!.dispatchEvent(new Event("load"));
      imgs[2]!.dispatchEvent(new Event("error"));
    });
    expect(shown()).toEqual([false, true, false, false, false, false, false, false]);
  });

  // A file that fails while the browser still says it is online used to leave its tile soft until a reload.
  it("tries a failed tile again after a growing wait, a few times, then once more on the next change of the view", async () => {
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    await look([1], 3200);
    const img = imgs[1] as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("tile-1.webp");
    // Count each time the tile is given its file.
    let sets = 0;
    Object.defineProperty(img, "src", {
      configurable: true,
      get: () => img.getAttribute("src"),
      set: (v: string) => {
        sets++;
        img.setAttribute("src", v);
      },
    });
    const fail = (): void => {
      act(() => {
        img.dispatchEvent(new Event("error"));
      });
    };
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      for (const wait of RETRY_DELAYS_MS) {
        const before = sets;
        fail();
        vi.advanceTimersByTime(wait - 1);
        expect(sets, `not yet, ${wait}`).toBe(before);
        vi.advanceTimersByTime(1);
        expect(sets, `after ${wait}`).toBe(before + 1);
      }
      // Out of tries: another failure sets nothing, however long it waits.
      const spent = sets;
      fail();
      vi.advanceTimersByTime(60_000);
      expect(sets).toBe(spent);
    } finally {
      vi.useRealTimers();
    }
    // The next change of the view gives it a fresh set of tries.
    const spent = sets;
    await look([1], 3300);
    expect(sets).toBe(spent + 1);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      fail();
      vi.advanceTimersByTime(RETRY_DELAYS_MS[0]!);
      expect(sets).toBe(spent + 2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a retry that falls due while offline waits for the network, and never loads on a zoomed-out map", async () => {
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    await look([1], 3200);
    const img = imgs[1] as HTMLImageElement;
    let sets = 0;
    Object.defineProperty(img, "src", {
      configurable: true,
      get: () => img.getAttribute("src"),
      set: (v: string) => {
        sets++;
        img.setAttribute("src", v);
      },
    });
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      act(() => {
        img.dispatchEvent(new Event("error"));
      });
      vi.advanceTimersByTime(RETRY_DELAYS_MS[0]!);
      expect(sets).toBe(0);
    } finally {
      vi.useRealTimers();
    }
    // Zoomed out while still offline, then back online: still nothing.
    await look([1], 800);
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(sets).toBe(0);
    // Back online and zoomed in: the tile starts over.
    await look([1], 3200);
    expect(sets).toBe(1);
  });

  it("does not try a tile again once its file has loaded", async () => {
    await render(
      <div id="world">
        <SharpTiles tiles={tiles} size={size} />
      </div>,
    );
    await settle();
    await look([1], 3200);
    const img = imgs[1] as HTMLImageElement;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      act(() => {
        img.dispatchEvent(new Event("load"));
        img.dispatchEvent(new Event("error"));
      });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("loads nothing in the tutorial, which plays with no network request at all (#647)", async () => {
    await render(
      <SharpTilesWanted value={false}>
        <div id="world">
          <SharpTiles tiles={tiles} size={size} />
        </div>
      </SharpTilesWanted>,
    );
    await settle();
    await look([0, 1], 3200);
    expect(srcs()).toEqual(Array(8).fill(null));
  });
});
