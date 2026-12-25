// @vitest-environment happy-dom
// The rival moves again before the viewer has answered: the recap tells the new move, and what the viewer tapped away
// does not come back with it (owner, 24 Dec 2026: it stays until tapped away or the rival moves again).
import type { GameEvent } from "@terminal-dusk/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { NOTES_TAP_GUARD_MS } from "../map/notesWatch.ts";
import { moved, placed, quiet, screenAt, speedAt, tap, yesNo } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const played = (card: string): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side: "sae",
  card,
  as: "points",
});
const summary = (): Element | null => page.querySelector('[data-testid="move-summary"]');
const lines = (): string[] => [...(summary()?.children ?? [])].map((line) => line.textContent.trim());

describe("a recap that grows before the viewer answers", () => {
  const settings = () => speedAt("instant");
  const opened = { ...quiet(), viewer: "lio" as const };
  const one = moved(opened, [played("first"), placed("sae", "e2")]);
  const two = moved(one, [played("second"), placed("sae", "w2")], yesNo);

  it("tells both moves when the first was left on the screen", async () => {
    const speed = settings();
    for (const frame of [opened, one, two]) await render(screenAt(speed, frame));
    expect(lines()).toHaveLength(2);
  });

  it("tells only the new move when the first was tapped away", async () => {
    const speed = settings();
    await render(screenAt(speed, opened));
    await render(screenAt(speed, one));
    const first = lines();
    expect(first).toHaveLength(1);
    // Past the guard that ignores a tap on a recap that has only just appeared.
    vi.spyOn(performance, "now").mockReturnValue(performance.now() + NOTES_TAP_GUARD_MS + 1);
    await tap(summary());
    expect(summary()).toBeNull();
    await render(screenAt(speed, two));
    expect(lines()).toHaveLength(1);
    expect(lines()).not.toEqual(first);
  });
});
