// @vitest-environment happy-dom
// What follows the tutorial game's end (#667): Watch replay and back, New game starting the lesson again at chapter 1,
// and the full edition's end view; and, before the end, no Lead cards panel over the coach (#1084). The whole screen is mounted in a stand-in page (happy-dom), so its buttons are
// really pressed and React does the rest. The game is answered through the screen's own session, and the AI is the
// stand-in, which needs no Web Worker.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import type { TutorialEdition } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_OPENING, openingPicks, rememberOpening } from "../game/endPanelData.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import type { StandIn } from "../vsAi/test/standInAi.ts";
import { OFFER_TEXT } from "./FullGameOffer.tsx";
import { playUntil, pub } from "./test/playTutorial.ts";
import type { TutorialSession } from "./tutorialSession.ts";
import { COACHING_OVER, COACHING_OVER_GAME_ENDED } from "./TutorialCoach.tsx";
import { TutorialScreen } from "./TutorialScreen.tsx";

/** Every session the screen has made, in order. The sessions are the real ones. */
const made = vi.hoisted((): TutorialSession[] => []);
vi.mock("./tutorialSession.ts", async () => {
  const actual = await vi.importActual<typeof import("./tutorialSession.ts")>("./tutorialSession.ts");
  return {
    createTutorialSession: (...args: Parameters<typeof actual.createTutorialSession>) => {
      const session = actual.createTutorialSession(...args);
      made.push(session);
      return session;
    },
  };
});

const lesson = TUTORIAL_LESSONS[0]!;
const chapterOne = lesson.chapters[0]!;
/** These sessions are free ones, so the first box says the game ends after Era 1. */
const firstWords = [chapterOne.steps[0]!.variants![0]!.say].flat()[0]!;
/** A whole game takes seconds, and several times as long on a loaded machine: the longest took 9 s alone and 26 s beside the other packages. */
const GAME_LIMIT = 120_000;

// With no move speed setting the screen runs at Instant, where the rival waits two real seconds while new coach words
// show (coachBeat.ts, which has its own tests). Nothing here asks about that wait, and the coach places itself every
// animation frame throughout it, which made these tests slow. playUntil also counts the wait in turns of its loop.
vi.mock("./coachBeat.ts", async (original) => ({
  ...(await original<typeof import("./coachBeat.ts")>()),
  coachBeatFor: () => 0,
}));

/** Every way the page could reach the network; each call is recorded and none gets through. */
const network = vi.fn();
let screen: HTMLElement;
let root: Root;
let ai: StandIn;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource"])
    vi.stubGlobal(name, function reach(...args: unknown[]) {
      network(name, ...args);
      throw new Error(`no network in this test: ${name}`);
    });
  vi.spyOn(navigator, "sendBeacon").mockImplementation((url) => {
    network("sendBeacon", url);
    return false;
  });
  network.mockClear();
  made.length = 0;
  ai = standInAi();
  screen = document.body.appendChild(document.createElement("div"));
  root = createRoot(screen);
});

afterEach(async () => {
  await act(async () => root.unmount());
  screen.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const buttons = (name: string, within: Element = screen): HTMLButtonElement[] =>
  [...within.querySelectorAll("button")].filter((button) => button.textContent === name);

/** Presses the one button of that name, which must be able to be pressed. */
async function press(name: string, within?: Element): Promise<void> {
  const found = buttons(name, within);
  expect(found, `buttons named "${name}"`).toHaveLength(1);
  expect(found[0]!.disabled).toBe(false);
  await act(async () => found[0]!.click());
}

async function play(started: TutorialSession, done: (s: TutorialSession) => boolean): Promise<void> {
  await act(() => playUntil(started, done));
}

/** Opens the screen on its own new game. */
async function openGame(edition: TutorialEdition): Promise<TutorialSession> {
  await act(async () =>
    root.render(
      <TutorialScreen
        clock={() => 1_700_000_000_000}
        newSeed={() => "tutorial-end-seed"}
        newAiSeed={() => 5}
        makeAi={ai.makeAi}
        lesson={lesson}
        edition={edition}
      />,
    ),
  );
  expect(made).toHaveLength(1);
  return made[0]!;
}

/** Opens the screen and plays its game to the end. */
async function finishedGame(edition: TutorialEdition): Promise<TutorialSession> {
  const started = await openGame(edition);
  await play(started, (s) => pub(s).status.kind === "over");
  await walkScoring();
  return started;
}

/** What waits for the player before the end shows: a scoring walk, a reveal, or an era's event (#1106). */
const HOLDS = ["scoring-card", "scoring-total", "reveal-panel", "era-event"].map((id) => `[data-testid="${id}"]`);

/** An era's scoring walks before its frame shows (#777): Escape skips each walk and closes its total. */
async function walkScoring(): Promise<void> {
  for (let i = 0; i < 12 && screen.querySelector(HOLDS.join()); i++)
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
}

/** The coach's words, without its buttons (#781). */
const coachText = (): string => screen.querySelector(".tutorial-coach-body")?.textContent ?? "";
const replayControls = () => screen.querySelector('nav[aria-label="Replay controls"]');
const replayMenu = (): Element => screen.querySelector(".game-menu-body")!;

const gameOverPanel = (): Element => screen.querySelector('[data-testid="game-over-panel"]')!;

/** The end view: the Game over panel (#1084) with the result and both end buttons, and no replay. */
function expectEndView(): void {
  expect(screen.textContent).toContain("Game over: ");
  const panel = gameOverPanel();
  expect(panel, "the Game over panel").not.toBeNull();
  expect(panel.textContent).toContain("Game over");
  expect(panel.textContent).toMatch(/ wins|It is a draw/);
  expect(buttons("See the replay", panel)).toHaveLength(1);
  expect(buttons("New game", panel)).toHaveLength(1);
  expect(replayControls()).toBeNull();
}

describe("while the tutorial's game runs", () => {
  it(
    "shows the coach and no Lead cards panel once both sides' lead cards are known (#1084)",
    async () => {
      const started = await openGame("free");
      let opening = NO_OPENING;
      await play(started, (s) => {
        opening = rememberOpening(opening, s.session.getSnapshot().frame!);
        return openingPicks(opening, pub(s)) !== null;
      });
      expect(coachText()).not.toBe("");
      expect(screen.querySelector('[data-testid="opening-panel"]')).toBeNull();
    },
    GAME_LIMIT,
  );
});

describe("after the tutorial's game ends", () => {
  it(
    "Watch replay shows the replay and its controls, and closing it returns to the end view",
    async () => {
      await finishedGame("free");
      expectEndView();

      await press("See the replay", gameOverPanel());
      expect(replayControls()?.textContent).toMatch(/Move 1 of \d+/);
      // The replayed game screen has its own "Close" buttons, so these are looked for among the replay's controls.
      for (const name of ["First", "Back", "Forward", "Last"])
        expect(buttons(name, replayControls()!), `replay control "${name}"`).toHaveLength(1);
      // Close is in the strip's menu (#770).
      expect(buttons("Close", replayMenu())).toHaveLength(1);
      expect(buttons("Watch replay")).toHaveLength(0);
      expect(buttons("New game")).toHaveLength(0);
      expect(screen.textContent).not.toContain(OFFER_TEXT);
      await press("Forward", replayControls()!);
      expect(replayControls()?.textContent).toMatch(/Move 2 of \d+/);

      await press("Close", replayMenu());
      expectEndView();
      expect(screen.textContent).toContain(OFFER_TEXT);
      // The same finished game, not a new one.
      expect(made).toHaveLength(1);
      expect(network).not.toHaveBeenCalled();
    },
    GAME_LIMIT,
  );

  it(
    "New game starts a new session, coached again from chapter 1",
    async () => {
      const first = await finishedGame("free");
      expect(lesson.id, "the screen's lesson is the real one").toBe("first-game");
      // The free game is over, so its last line drops "From here it's a normal game." (owner, 28 Nov 2026, in chat).
      expect(coachText()).toBe(COACHING_OVER_GAME_ENDED);
      expect(coachText()).not.toContain("normal game");
      expect(coachText()).not.toContain(COACHING_OVER);
      expect(coachText()).not.toContain(firstWords);
      const stopped = ai.stops;

      await press("New game", gameOverPanel());
      expect(made).toHaveLength(2);
      const second = made[1]!;
      expect(second.session).not.toBe(first.session);
      expect(ai.stops).toBe(stopped + 1);
      expect(screen.textContent).not.toContain("Game over: ");

      await play(second, (s) => s.match!.coaching().text !== null);
      expect(coachText()).toContain(chapterOne.title);
      expect(coachText()).toContain(firstWords);
      expect(coachText()).not.toContain(COACHING_OVER);
      expect(network).not.toHaveBeenCalled();
    },
    GAME_LIMIT,
  );

  it(
    "the full edition's end view shows the result, Watch replay and New game, and no Full Game offer",
    async () => {
      const started = await finishedGame("full");
      // Past Era 1, where the free game ends.
      expect(pub(started).turn).toBeGreaterThan(3);
      expectEndView();
      expect(screen.textContent).not.toContain(OFFER_TEXT);
      expect(screen.querySelector(".full-game-offer")).toBeNull();
      expect(network).not.toHaveBeenCalled();
    },
    GAME_LIMIT,
  );
});
