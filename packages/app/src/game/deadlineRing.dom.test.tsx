// @vitest-environment happy-dom
// The deadline ring runs down (#771): redrawn once a second from the clock, so its fill at two points in time comes
// from a fixed clock moved by hand and fake timers, with no real waiting.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeadlineRing, RING_REDRAW_MS } from "./sideEmblem.tsx";
import { DAY_MS } from "./turnCues.ts";

let page: HTMLElement;
let root: Root;
let clock = 0;
const now = (): number => clock;
const fill = (): string | null => page.querySelector(".side-ring")?.getAttribute("data-fill") ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  page = document.createElement("div");
  document.body.append(page);
  root = createRoot(page);
});
afterEach(() => {
  act(() => root.unmount());
  page.remove();
  vi.useRealTimers();
});

describe("the deadline ring empties as its deadline nears", () => {
  it("is full at the start of a three-day deadline and half full a day and a half later, redrawn by its timer", async () => {
    const at = 3 * DAY_MS;
    clock = 0;
    await act(async () => root.render(<DeadlineRing deadline={{ at, days: 3 }} now={now} />));
    expect(fill()).toBe("100");
    clock = 1.5 * DAY_MS;
    expect(fill()).toBe("100");
    await act(async () => vi.advanceTimersByTime(RING_REDRAW_MS));
    expect(fill()).toBe("50");
  });

  it("is empty once the deadline has passed, and stays empty", async () => {
    clock = 0;
    await act(async () => root.render(<DeadlineRing deadline={{ at: 500, days: 1 }} now={now} />));
    expect(fill()).toBe("1");
    expect(page.querySelector(".side-ring-fill")).not.toBeNull();
    clock = 500;
    await act(async () => vi.advanceTimersByTime(RING_REDRAW_MS));
    expect(fill()).toBe("0");
    // No fill stroke at all, so its round cap can't leave a dot at the top of an empty ring.
    expect(page.querySelector(".side-ring-fill")).toBeNull();
    expect(page.querySelector(".side-ring-track")).not.toBeNull();
    clock = 10_000;
    await act(async () => vi.advanceTimersByTime(RING_REDRAW_MS));
    expect(fill()).toBe("0");
  });

  it("keeps redrawing every second even when the clock reads the same twice", async () => {
    const at = 3 * DAY_MS;
    clock = 0;
    await act(async () => root.render(<DeadlineRing deadline={{ at, days: 3 }} now={now} />));
    await act(async () => vi.advanceTimersByTime(RING_REDRAW_MS));
    await act(async () => vi.advanceTimersByTime(RING_REDRAW_MS));
    expect(fill()).toBe("100");
    clock = 1.5 * DAY_MS;
    await act(async () => vi.advanceTimersByTime(RING_REDRAW_MS));
    expect(fill()).toBe("50");
  });
});
