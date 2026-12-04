import { describe, expect, it } from "vitest";
import { memoryStore } from "../../platform/storage.ts";
import {
  BEAT_MS,
  DEFAULT_SPEED,
  MOVE_SPEEDS,
  SPEED_KEY,
  beatMs,
  ownBeatMs,
  parseSpeed,
  speedSettings,
} from "./moveSpeed.ts";

describe("the move speed setting", () => {
  it("offers Slow, Normal, Fast and Instant, and a new player starts at Normal", () => {
    expect(MOVE_SPEEDS).toEqual(["slow", "normal", "fast", "instant"]);
    expect(DEFAULT_SPEED).toBe("normal");
  });

  it("gives each beat about 0.7 s at Normal, longer at Slow, shorter at Fast and none at Instant", () => {
    expect(BEAT_MS.normal).toBe(700);
    expect(BEAT_MS.slow).toBeGreaterThan(BEAT_MS.normal);
    expect(BEAT_MS.fast).toBeLessThan(BEAT_MS.normal);
    expect(BEAT_MS.instant).toBe(0);
  });

  it("plays the viewer's own events at Fast, or faster when the chosen speed is faster", () => {
    expect(ownBeatMs("slow")).toBe(BEAT_MS.fast);
    expect(ownBeatMs("normal")).toBe(BEAT_MS.fast);
    expect(ownBeatMs("fast")).toBe(BEAT_MS.fast);
    expect(ownBeatMs("instant")).toBe(0);
    expect(beatMs("slow")).toBe(BEAT_MS.slow);
  });

  it("reads a saved speed, and the default for anything else", () => {
    expect(parseSpeed("fast")).toBe("fast");
    expect(parseSpeed("instant")).toBe("instant");
    expect(parseSpeed(null)).toBe("normal");
    expect(parseSpeed("warp")).toBe("normal");
    expect(parseSpeed('"fast"')).toBe("normal");
  });

  it("is kept between games: a choice is saved, and read back by the next setting made over the same store", async () => {
    const store = memoryStore();
    const first = speedSettings(store);
    await first.loaded;
    expect(first.get()).toBe("normal");
    first.set("slow");
    expect(first.get()).toBe("slow");
    expect(await store.get(SPEED_KEY)).toBe("slow");
    const next = speedSettings(store);
    await next.loaded;
    expect(next.get()).toBe("slow");
  });

  it("tells its listeners of each change, and a choice made before the saved one is read wins over it", async () => {
    const store = memoryStore();
    await store.set(SPEED_KEY, "fast");
    const settings = speedSettings(store);
    let told = 0;
    const stop = settings.subscribe(() => told++);
    settings.set("instant");
    await settings.loaded;
    expect(settings.get()).toBe("instant");
    expect(told).toBe(1);
    stop();
    settings.set("slow");
    expect(told).toBe(1);
  });
});
