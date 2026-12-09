// @vitest-environment happy-dom
// Frames that reach the screen in one render (docs/follow-ups.md, 1 Dec, reviewer on #818; architect, 9 Dec): when an
// era's scoring frame and a newer frame arrive together, the screen is drawn once with the newer frame, and the page
// hands the frames it skipped beside it (`recent`). The move player plays each of them in order, so the older frame's
// moves still play and its scoring still walks.
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { isWalking, scored } from "../test/scoringFixture.ts";
import { moved, placed, quiet, readers, screenAt, speedAt, tap, wait, yesNo } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();
const { line, choices } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
});

const DUNMOOR = "SAE placed 1 influence in Dunmoor for 1 point.";
const button = (name: string): HTMLButtonElement | null =>
  [...page.querySelectorAll("button")].find((b) => b.textContent === name) ?? null;

/** The frame that scores Era 1, with SAE's placement in Dunmoor before the scoring. */
const placeThenScore = (from: Frame): Frame => {
  const frame = scored(from, null);
  return { ...frame, events: [placed("sae", "e2"), ...frame.events] };
};

describe("two frames drawn in one render", () => {
  it("still plays the older frame's move and walks its scoring, then the newer frame", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start, { recent: [start] }));
    const scoring = placeThenScore(start);
    const newer = moved(scoring, [placed("lio", "e2")], yesNo);
    await render(screenAt(settings, newer, { recent: [start, scoring, newer] }));
    expect(line()).toBe(DUNMOOR);
    await wait(700);
    expect(isWalking(page)).toBe(true);
    expect(choices()).toBe(0);
    await tap(button("Show the total"));
    await tap(button("Continue"));
    expect(isWalking(page)).toBe(false);
    expect(line()).toBe("LIO placed 1 influence in Dunmoor for 1 point.");
    await wait(700);
    expect(choices()).toBeGreaterThan(0);
  });

  it("walks the scoring at Instant too, with no move to play", async () => {
    const settings = speedAt("instant");
    const start = quiet();
    await render(screenAt(settings, start, { recent: [start] }));
    const scoring = placeThenScore(start);
    const newer = moved(scoring, [placed("lio", "e2")], yesNo);
    await render(screenAt(settings, newer, { recent: [start, scoring, newer] }));
    expect(isWalking(page)).toBe(true);
    await tap(button("Show the total"));
    await tap(button("Continue"));
    expect(isWalking(page)).toBe(false);
    expect(choices()).toBeGreaterThan(0);
  });

  it("plays the older frame's move before the newer one's", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start, { recent: [start] }));
    const first = moved(start, [placed("sae", "e2")]);
    const second = moved(first, [placed("lio", "e2")], yesNo);
    await render(screenAt(settings, second, { recent: [start, first, second] }));
    expect(line()).toBe(DUNMOOR);
    await wait(700);
    expect(line()).toBe("LIO placed 1 influence in Dunmoor for 1 point.");
  });

  it("does not play again frames the screen has shown", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    const first = moved(start, [placed("sae", "e2")]);
    await render(screenAt(settings, start, { recent: [start] }));
    await render(screenAt(settings, first, { recent: [start, first] }));
    await wait(700);
    const second = moved(first, [placed("lio", "e2")], yesNo);
    await render(screenAt(settings, second, { recent: [start, first, second] }));
    expect(line()).toBe("LIO placed 1 influence in Dunmoor for 1 point.");
  });
});
