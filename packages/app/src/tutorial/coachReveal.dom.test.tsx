// @vitest-environment happy-dom
// The coach brings the place its step explains into view (#781 follow-up): a country the map is dragged away from is
// revealed, a region is zoomed to when the map is zoomed in, once per step, and never during a move that plays.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachFocus } from "../game/coachFocus.ts";
import { moved, placed, quiet, screenAt, speedAt, wait } from "../game/movePlayer/test/moveFixture.tsx";
import { testScreen } from "../test/screen.ts";

/** What the map was asked: a rectangle revealed, a region shown. */
const asked = vi.hoisted(() => [] as string[]);
const state = vi.hoisted(() => ({ whole: true }));

vi.mock("../game/map/mapControl.ts", async (original) => {
  const real = await original<typeof import("../game/map/mapControl.ts")>();
  return {
    ...real,
    controlMap: (...args: Parameters<typeof real.controlMap>) => {
      const made = real.controlMap(...args);
      return {
        ...made,
        scale: () => 1,
        plaque: () => ({ w: 40, h: 20 }),
        isWhole: () => state.whole,
        reveal: () => asked.push("reveal"),
        show: (_extent: unknown, region: string) => asked.push(`show ${region}`),
        whole: () => asked.push("whole"),
      };
    },
  };
});

const { render } = testScreen();
const settings = speedAt("normal");

const focusing = (focus: CoachFocus, frame = quiet()) => (
  <CoachFocus.Provider value={focus}>{screenAt(settings, frame)}</CoachFocus.Provider>
);
const country = (step: string): CoachFocus => ({ step, place: { country: "e2" } });
const region = (step: string): CoachFocus => ({ step, place: { region: "east" } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  asked.length = 0;
  state.whole = true;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the map for the coach's step", () => {
  it("reveals the country a step explains once, not again for a new frame, and again for a new step", async () => {
    const start = quiet();
    await render(focusing(country("0:0"), start));
    expect(asked).toEqual(["reveal"]);
    await render(focusing(country("0:0"), moved(start, [])));
    expect(asked).toEqual(["reveal"]);
    await render(focusing(country("0:1"), moved(start, [])));
    expect(asked).toEqual(["reveal", "reveal"]);
  });

  it("makes no call for a region while the whole map shows: every region is in view", async () => {
    await render(focusing(region("0:0")));
    expect(asked).toEqual([]);
  });

  it("zooms to a region the step explains when the map is zoomed in", async () => {
    state.whole = false;
    await render(focusing(region("0:0")));
    expect(asked).toEqual(["show east"]);
  });

  it("waits for a rival's move to end before it brings the place into view", async () => {
    const start = quiet();
    await render(focusing(null, start));
    await render(focusing(country("0:0"), moved(start, [placed("sae", "e2")])));
    expect(asked).not.toContain("reveal");
    await wait(2000);
    expect(asked.filter((a) => a === "reveal")).toHaveLength(1);
  });

  it("makes no call for a step about no place", async () => {
    await render(focusing(null));
    expect(asked).toEqual([]);
  });
});
