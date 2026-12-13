// The coach panel is placed again only when the screen holds still (audit F5): a drag moves the glowing countries every
// frame, and the free-spot search takes 12 to 80 ms a frame on a phone.
import { describe, expect, it, vi } from "vitest";
import { SETTLE_MS, settle, type Settling } from "./coachSettle.ts";
import type { Place } from "./coachPlace.ts";

/** Nothing ever lies on the kept spot. */
const still = { fits: () => true, fallbacks: () => [] };
const spot = (left: number): Place => ({ left, top: 70, height: 180, beside: false });

describe("settle", () => {
  it("searches once for a panel never placed, then not again while nothing changes", () => {
    const search = vi.fn(() => spot(10));
    let state = settle(undefined, "a", "m1", 0, search, still);
    for (let t = 16; t < 1000; t += 16) state = settle(state, "a", "m1", t, search, still);
    expect(search).toHaveBeenCalledTimes(1);
    expect(state.place).toEqual(spot(10));
  });

  it("runs no search on moving frames: the last spot stays until the boxes hold still", () => {
    const search = vi.fn(() => spot(10));
    let state: Settling = settle(undefined, "a", "m0", 0, search, still);
    for (let i = 1; i <= 60; i++) state = settle(state, "a", `m${i}`, i * 16, search, still);
    expect(search).toHaveBeenCalledTimes(1);
    expect(state.place).toEqual(spot(10));
  });

  it("places again once the moved boxes have stayed put for the settle time", () => {
    const search = vi.fn().mockReturnValueOnce(spot(10)).mockReturnValueOnce(spot(99));
    let state = settle(undefined, "a", "m0", 0, search, still);
    state = settle(state, "a", "m1", 100, search, still);
    state = settle(state, "a", "m1", 100 + SETTLE_MS - 1, search, still);
    expect(search).toHaveBeenCalledTimes(1);
    state = settle(state, "a", "m1", 100 + SETTLE_MS, search, still);
    expect(search).toHaveBeenCalledTimes(2);
    expect(state.place).toEqual(spot(99));
  });

  it("places at once when what a drag does not move changes, such as the panel's own size", () => {
    const search = vi.fn(() => spot(10));
    let state = settle(undefined, "a", "m0", 0, search, still);
    state = settle(state, "b", "m1", 16, search, still);
    expect(search).toHaveBeenCalledTimes(2);
    expect(state.fixed).toBe("b");
  });

  it("moves to a fallback spot, with no search, when something moves onto the kept spot mid-drag", () => {
    const search = vi.fn(() => spot(10));
    const near = { fits: (place: Place) => place.left !== 10, fallbacks: () => [spot(10), spot(99)] };
    let state = settle(undefined, "a", "m0", 0, search, near);
    for (let i = 1; i <= 60; i++) state = settle(state, "a", `m${i}`, i * 16, search, near);
    expect(search).toHaveBeenCalledTimes(1);
    expect(state.place).toEqual(spot(99));
  });

  it("keeps the spot when no fallback is clear either", () => {
    const search = vi.fn(() => spot(10));
    const near = { fits: () => false, fallbacks: () => [spot(50)] };
    let state = settle(undefined, "a", "m0", 0, search, near);
    state = settle(state, "a", "m1", 16, search, near);
    expect(state.place).toEqual(spot(10));
    expect(search).toHaveBeenCalledTimes(1);
  });
});
