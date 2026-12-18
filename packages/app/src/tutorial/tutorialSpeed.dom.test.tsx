// @vitest-environment happy-dom
// The tutorial screen hands the app's move speed to its session (TutorialScreen.tsx): the coach's beat is COACH_BEAT_MS at
// Instant and none at the other speeds, and a change of speed mid-lesson counts from the next reply, without a restart.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoveSpeedContext } from "../game/movePlayer/SpeedControl.tsx";
import { speedAt } from "../game/movePlayer/test/moveFixture.tsx";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { COACH_BEAT_MS } from "./coachBeat.ts";
import type { TutorialSession } from "./tutorialSession.ts";
import { TutorialScreen } from "./TutorialScreen.tsx";

/** The beat reader each session was made with, in order; the sessions are the real ones. */
const beats = vi.hoisted((): Array<() => number> => []);
vi.mock("./tutorialSession.ts", async () => {
  const actual = await vi.importActual<typeof import("./tutorialSession.ts")>("./tutorialSession.ts");
  return {
    createTutorialSession: (...args: Parameters<typeof actual.createTutorialSession>): TutorialSession => {
      beats.push(args[0].coachBeatMs ?? (() => 0));
      return actual.createTutorialSession(...args);
    },
  };
});

let screen: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  beats.length = 0;
  screen = document.body.appendChild(document.createElement("div"));
  root = createRoot(screen);
});
afterEach(async () => {
  await act(async () => root.unmount());
  screen.remove();
  vi.unstubAllGlobals();
});

describe("the move speed reaches the tutorial's session", () => {
  const draw = (settings: ReturnType<typeof speedAt>) =>
    act(async () =>
      root.render(
        <MoveSpeedContext.Provider value={settings}>
          <TutorialScreen
            clock={() => 1_700_000_000_000}
            newSeed={() => "tutorial-speed-seed"}
            newAiSeed={() => 5}
            makeAi={standInAi().makeAi}
            lesson={TUTORIAL_LESSONS[0]!}
          />
        </MoveSpeedContext.Provider>,
      ),
    );

  it("holds the AI's reply a beat at Instant, and not at another speed", async () => {
    await draw(speedAt("instant"));
    expect(beats).toHaveLength(1);
    expect(beats[0]!()).toBe(COACH_BEAT_MS);
    beats.length = 0;
    await act(async () => root.unmount());
    root = createRoot(screen);
    await draw(speedAt("normal"));
    expect(beats[0]!()).toBe(0);
  });

  it("follows a change of speed mid-lesson, on the session already running", async () => {
    const settings = speedAt("instant");
    await draw(settings);
    const read = beats[0]!;
    expect(read()).toBe(COACH_BEAT_MS);
    await act(async () => settings.set("normal"));
    expect(read()).toBe(0);
    await act(async () => settings.set("instant"));
    expect(read()).toBe(COACH_BEAT_MS);
    expect(beats).toHaveLength(1);
  });
});
