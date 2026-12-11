// @vitest-environment happy-dom
// The move player in each mode (#885): an era's scoring walks after the events before it; watching (no answers) plays
// the moves too; the replay plays only its next step, with no event at Fast; the menu's speed setting is kept; and the
// tutorial's coach keeps the coaching of the step the screen shows until the move has finished.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "../../platform/storage.ts";
import { testScreen } from "../../test/screen.ts";
import { TutorialCoach } from "../../tutorial/TutorialCoach.tsx";
import { NO_COACHING } from "../../tutorial/tutorialMatch.ts";
import type { TutorialCoaching } from "../../tutorial/tutorialMatch.ts";
import { GamePage } from "../GamePage.tsx";
import { isWalking, scored } from "../test/scoringFixture.ts";
import { SPEED_KEY } from "./moveSpeed.ts";
import type { SpeedSettings } from "./moveSpeed.ts";
import {
  moved,
  placed,
  quiet,
  readers,
  reducedMotion,
  screenAt,
  speedAt,
  tap,
  wait,
  yesNo,
} from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();
const { line, skip, choices } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DUNMOOR = "SAE placed 1 influence in Dunmoor for 1 point.";
const button = (name: string): HTMLButtonElement | undefined =>
  [...page.querySelectorAll("button")].find((b) => b.textContent === name);

/** The frame that scores Era 1, with SAE's placement in Dunmoor before the scoring and the viewer's decision after. */
const placeThenScore = (from: Frame): Frame => {
  const frame = scored(from, yesNo);
  return { ...frame, events: [placed("sae", "e2"), ...frame.events] };
};

describe("an era's scoring walks after the events before it (#885)", () => {
  it("plays the placement, then walks the scoring, then shows the decision", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    await render(screenAt(settings, placeThenScore(start)));
    expect(line()).toBe(DUNMOOR);
    expect(isWalking(page)).toBe(false);
    await wait(700);
    expect(line()).toBeNull();
    expect(isWalking(page)).toBe(true);
    expect(choices()).toBe(0);
    await tap(button("Show the total") ?? null);
    await tap(button("Continue") ?? null);
    expect(isWalking(page)).toBe(false);
    expect(choices()).toBeGreaterThan(0);
  });

  it.each([
    ["nothing waits behind it", false],
    ["a newer frame waits behind it", true],
  ])("closes a menu left open as the scoring card appears when %s (agy on #895)", async (_, behind) => {
    const menuOpen = (): boolean => page.querySelector<HTMLElement>(".game-menu-body")?.hidden === false;
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    const scoring = placeThenScore(start);
    await render(screenAt(settings, scoring));
    if (behind) {
      const next: Decision = { ...yesNo, id: "d8" };
      await render(screenAt(settings, moved(scoring, [placed("sae", "e1")], next)));
    }
    // The tap that opens the menu also skips the placement, and the scoring card appears.
    await tap(page.querySelector(".game-menu-button"));
    expect(menuOpen()).toBe(true);
    await wait(0);
    expect(isWalking(page)).toBe(true);
    expect(menuOpen()).toBe(false);
  });

  it("still walks the scoring when the move is skipped before it", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    await render(screenAt(settings, placeThenScore(start)));
    await tap(skip());
    expect(line()).toBeNull();
    expect(isWalking(page)).toBe(true);
  });
});

describe("watching and the replay play the moves too (#885)", () => {
  it("plays the moves for a watcher, who has no answers", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start, {}, undefined));
    await render(screenAt(settings, moved(start, [placed("sae", "e2")]), {}, undefined));
    expect(line()).toBe(DUNMOOR);
    await wait(700);
    expect(line()).toBeNull();
  });

  it("plays a replay's next step at the chosen speed, the viewer's events too, and shows a jump at once", async () => {
    const settings = speedAt("normal");
    const replay = { soundPace: "step" as const };
    const start = quiet();
    await render(screenAt(settings, start, replay, undefined));
    const next = moved(start, [placed("lio", "e2"), placed("sae", "e1")]);
    await render(screenAt(settings, next, replay, undefined));
    expect(line()).toBe("LIO placed 1 influence in Dunmoor for 1 point.");
    // Nobody is "the viewer" in a past game: their own events are not hurried.
    await wait(350);
    expect(line()).toBe("LIO placed 1 influence in Dunmoor for 1 point.");
    await wait(350);
    expect(line()).toBe("SAE placed 1 influence in Birchmark for 1 point.");
    // A jump of several steps (the replay's slider) shows where it lands at once.
    const jump = { ...moved(next, [placed("sae", "e2")]), seq: next.seq + 3 };
    await render(screenAt(settings, jump, replay, undefined));
    expect(line()).toBeNull();
  });
});

describe("the move speed setting in the game's menu (#885)", () => {
  const radio = (name: string): HTMLInputElement | undefined =>
    [...page.querySelectorAll<HTMLLabelElement>(".game-speed label")]
      .find((label) => label.textContent === name)
      ?.querySelector("input") ?? undefined;

  it("offers Slow, Normal, Fast and Instant, and keeps the one chosen", async () => {
    const store = memoryStore();
    const settings = speedAt("normal", store);
    await render(screenAt(settings, quiet()));
    await tap(page.querySelector('[aria-label="Menu"]'));
    expect(page.querySelector(".game-speed legend")?.textContent).toBe("Move speed");
    expect([...page.querySelectorAll(".game-speed label")].map((label) => label.textContent)).toEqual([
      "Slow",
      "Normal",
      "Fast",
      "Instant",
    ]);
    expect(radio("Normal")?.checked).toBe(true);
    await tap(radio("Instant") ?? null);
    expect(radio("Instant")?.checked).toBe(true);
    expect(settings.get()).toBe("instant");
    expect(await store.get(SPEED_KEY)).toBe("instant");
  });

  it("says when the device asks for less motion", async () => {
    reducedMotion(true);
    await render(screenAt(speedAt("normal"), quiet()));
    await tap(page.querySelector('[aria-label="Menu"]'));
    expect(page.querySelector(".game-speed-note")?.textContent).toBe(
      "Your device asks for less motion, so moves show at once.",
    );
  });

  it("is not offered on a screen drawn with no setting", async () => {
    await render(screenAt(null, quiet()));
    expect(page.querySelector(".game-speed")).toBeNull();
  });
});

describe("the tutorial's coach waits for the move to finish (#885)", () => {
  const lesson = TUTORIAL_LESSONS[0]!;
  const said = (text: string): TutorialCoaching => ({
    ...NO_COACHING,
    text,
    chapter: "One",
    style: "coach",
    step: text,
  });
  const coached = (settings: SpeedSettings, frame: Frame, coaching: TutorialCoaching) => (
    <GamePage theme="terminal">
      {screenAt(settings, frame)}
      <TutorialCoach lesson={lesson} coaching={coaching} seq={frame.seq} />
    </GamePage>
  );
  const words = (): string | null => page.querySelector(".tutorial-coach-body")?.textContent ?? null;

  it("keeps the words of the step on the screen while the move plays, then shows the newest", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(coached(settings, start, said("Before the move.")));
    expect(words()).toContain("Before the move.");
    await act(async () => {});
    await render(coached(settings, moved(start, [placed("sae", "e2")], yesNo), said("Your turn now.")));
    expect(line()).toBe(DUNMOOR);
    expect(words()).toContain("Before the move.");
    expect(words()).not.toContain("Your turn now.");
    await wait(700);
    expect(words()).toContain("Your turn now.");
  });

  it("keeps the words of the step before an era's scoring while its walk is open, then shows the newest", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(coached(settings, start, said("Before the move.")));
    await act(async () => {});
    await render(coached(settings, placeThenScore(start), said("Your turn now.")));
    await wait(700);
    expect(isWalking(page)).toBe(true);
    expect(words()).toContain("Before the move.");
    await tap(button("Show the total") ?? null);
    expect(words()).toContain("Before the move.");
    await tap(button("Continue") ?? null);
    expect(words()).toContain("Your turn now.");
  });

  it("shows the newest words at once at Instant", async () => {
    const settings = speedAt("instant");
    const start = quiet();
    await render(coached(settings, start, said("Before the move.")));
    await render(coached(settings, moved(start, [placed("sae", "e2")], yesNo), said("Your turn now.")));
    expect(words()).toContain("Your turn now.");
  });
});
