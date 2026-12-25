// @vitest-environment happy-dom
// An era's event in a replay (#1106): the step that starts it shows the event large, Play stops there until the
// viewer moves on, and Continue or a step closes it. The event here is made up (game/test/eraEventKit.ts).
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EraEventsContext } from "../eraEvents.ts";
import { TEST_EVENT, eventFrame, label, lastTurn } from "../game/test/eraEventKit.ts";
import { acted, testScreen } from "../test/screen.ts";
import { cardAffiliation, cardQuestion } from "../testMode/fixture.ts";
import { ReplayScreen } from "./ReplayScreen.tsx";
import type { ReplayRecording } from "./recording.ts";

const { screen, render, press } = testScreen();
afterEach(() => {
  vi.useRealTimers();
});

const step = (frame: Frame, seq: number) => ({
  seq,
  events: frame.events,
  view: {
    public: frame.view.public,
    counts: frame.view.counts,
    meta: frame.view.meta,
    sides: { lio: { hand: [] }, sae: { hand: [] } },
  },
});
const before = lastTurn("spectator");
const started = eventFrame("spectator");
const recording = {
  matchId: before.matchId,
  seedHash: "0000",
  frames: [step({ ...before, events: [] }, 1), step(started, 2), step({ ...started, events: [] }, 3)],
} as unknown as ReplayRecording;

const show = (): Promise<void> =>
  render(
    <EraEventsContext.Provider value={[TEST_EVENT]}>
      <ReplayScreen
        recording={recording}
        label={label}
        question={cardQuestion}
        affiliation={cardAffiliation}
        stepMs={1000}
        onClose={() => {}}
      />
    </EraEventsContext.Provider>,
  );
const panel = (): HTMLElement | null => screen.querySelector('[data-testid="era-event"]');
const move = (): string => screen.querySelector(".replay-move")!.textContent;
const tick = (ms: number): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe("an era's event in a replay", () => {
  it("shows on the step that starts it, and goes with the next or the one before", async () => {
    await show();
    expect(panel()).toBeNull();
    await press("Forward");
    expect(panel()!.textContent).toContain(TEST_EVENT.text);
    expect(panel()!.textContent).toContain(TEST_EVENT.history);
    await press("Forward");
    expect(panel()).toBeNull();
    await press("Back");
    expect(panel()).not.toBeNull();
    await press("Back");
    expect(panel()).toBeNull();
  });

  it("closes with Continue, and shows again on coming back to the step", async () => {
    await show();
    await press("Forward");
    await press("Continue");
    expect(panel()).toBeNull();
    expect(move()).toBe("Move 2 of 3");
    await press("Forward");
    await press("Back");
    expect(panel()).not.toBeNull();
  });

  it("closes on Escape", async () => {
    await show();
    await press("Forward");
    await acted(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(panel()).toBeNull();
  });

  it("stops Play until the viewer moves on", async () => {
    vi.useFakeTimers();
    await show();
    await acted(() => screen.querySelectorAll("button").forEach((b) => b.textContent === "Play" && b.click()));
    await tick(1000);
    expect(move()).toBe("Move 2 of 3");
    await tick(5000);
    expect(move()).toBe("Move 2 of 3");
    expect(panel()).not.toBeNull();
  });
});
