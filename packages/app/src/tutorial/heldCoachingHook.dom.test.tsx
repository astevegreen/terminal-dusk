// @vitest-environment happy-dom
// At Instant the coach keeps the lesson's Log step up for a beat after the AI's answer replaces it (owner, 13 Dec 2026),
// and at Normal it does not: there the move player holds it while the AI's move plays.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoveSpeedContext } from "../game/movePlayer/SpeedControl.tsx";
import { speedSettings } from "../game/movePlayer/moveSpeed.ts";
import { memoryStore } from "../platform/storage.ts";
import { INSTANT_HOLD_MS, useHeldCoaching } from "./heldCoaching.ts";
import { NO_COACHING, type TutorialCoaching } from "./tutorialMatch.ts";

const log: TutorialCoaching = { ...NO_COACHING, text: "Both sides see every draw.", step: "intervene/3", piece: "log" };
const next: TutorialCoaching = { ...NO_COACHING, text: "Your turn.", step: "intervene/4" };

function Probe({ coaching }: Readonly<{ coaching: TutorialCoaching }>) {
  return <p>{useHeldCoaching(coaching, undefined).text}</p>;
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function render(speed: "instant" | "normal", coaching: TutorialCoaching): Promise<void> {
  const settings = speedSettings(memoryStore());
  settings.set(speed);
  await act(async () =>
    root.render(
      <MoveSpeedContext.Provider value={settings}>
        <Probe coaching={coaching} />
      </MoveSpeedContext.Provider>,
    ),
  );
}

describe("the Log step's hold at Instant", () => {
  it("keeps the Log words up for INSTANT_HOLD_MS after the next step arrives, then shows the next", async () => {
    await render("instant", log);
    await render("instant", next);
    expect(host.textContent).toBe("Both sides see every draw.");
    await act(async () => vi.advanceTimersByTime(INSTANT_HOLD_MS - 1));
    expect(host.textContent).toBe("Both sides see every draw.");
    await act(async () => vi.advanceTimersByTime(2));
    expect(host.textContent).toBe("Your turn.");
  });

  it("shows the next step at once at Normal speed", async () => {
    await render("normal", log);
    await render("normal", next);
    expect(host.textContent).toBe("Your turn.");
  });
});
