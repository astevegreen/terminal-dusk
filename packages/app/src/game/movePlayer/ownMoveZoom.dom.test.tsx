// @vitest-environment happy-dom
// The map stays still during the player's own move (#915): placing several influence never zooms the map in or out
// between the clicks, while the rival's move still zooms to the region of each of its events (#885).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { moved, placed, quiet, screenAt, speedAt, wait } from "./test/moveFixture.tsx";

/** Every zoom the map is asked for: a region shown, or the whole map. */
const zooms = vi.hoisted(() => [] as string[]);

vi.mock("../map/mapControl.ts", async (original) => {
  const real = await original<typeof import("../map/mapControl.ts")>();
  return {
    ...real,
    controlMap: (...args: Parameters<typeof real.controlMap>) => {
      const made = real.controlMap(...args);
      return {
        ...made,
        show: (extent: Parameters<typeof made.show>[0], region: string) => {
          zooms.push(region);
          made.show(extent, region);
        },
        whole: () => {
          zooms.push("whole");
          made.whole();
        },
      };
    },
  };
});

const { render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  zooms.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the map during a move (#915)", () => {
  it("a move of the player's own that places several influence leaves the view unchanged between clicks", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    // The viewer (LIO) places in Dunmoor, then Birchmark, each click a new frame: east, then west.
    const first = moved(start, [placed("lio", "e2")]);
    await render(screenAt(settings, first));
    await wait(100);
    const second = moved(first, [placed("lio", "e1"), placed("lio", "w1")]);
    await render(screenAt(settings, second));
    await wait(2000);
    expect(zooms).toEqual([]);
  });

  it("the rival's move still zooms to the region of each event, and back to the whole map at its end", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    await render(screenAt(settings, moved(start, [placed("sae", "e2"), placed("sae", "w1")])));
    expect(zooms).toEqual(["east"]);
    await wait(700);
    expect(zooms).toEqual(["east", "west"]);
    await wait(700);
    expect(zooms).toEqual(["east", "west", "whole"]);
  });
});
