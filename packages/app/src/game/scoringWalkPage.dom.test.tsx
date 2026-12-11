// @vitest-environment happy-dom
// During an era's scoring walk the whole page wears the era being scored, not the game screen alone (#785): the theme
// files style everything inside an element that wears their theme, so a page in the next era would reach into the held
// game, and what the page draws beside the game (the tutorial coach, the Test mode bar) would change too soon. Checked
// in each live view: against the AI, online, watching and Test mode. The strip's words are in
// scoringWalkEra.dom.test.tsx; what the menus and rings say during a hold is in scoringWalkHeld.dom.test.tsx.
import type { GameEvent, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { OnlineGameView } from "../online/OnlineGameView.tsx";
import { WatchView } from "../online/watch/WatchView.tsx";
import { MoveSpeedContext } from "./movePlayer/SpeedControl.tsx";
import { speedAt } from "./movePlayer/test/moveFixture.tsx";
import { testScreen } from "../test/screen.ts";
import type { Snapshot, TestSession } from "../testMode/session.ts";
import { TestModeView } from "../testMode/TestModeScreen.tsx";
import type { VsAiSession, VsAiSnapshot } from "../vsAi/session.ts";
import { VsAiView } from "../vsAi/VsAiScreen.tsx";
import { display, laterFrame, online, onlineGame, openingFrame, scoringFrame } from "./test/walkPageFixture.ts";

const { screen, render, press } = testScreen();

/** What the two local sessions' snapshots share; each view reads only these fields here. */
const local = (frame: Frame, recent: readonly Frame[] = [frame]) => ({
  frame,
  recent,
  log: [],
  era: frame.view.public.era ?? null,
  refusal: null,
  replayReady: false,
});
const vsAi = (frame: Frame, recent?: readonly Frame[]) =>
  ({ ...local(frame, recent), aiRefusal: null, tier: "easy" }) as unknown as VsAiSnapshot;
const testMode = (frame: Frame, recent?: readonly Frame[]) =>
  ({ ...local(frame, recent), viewer: "lio", seed: "s" }) as unknown as Snapshot;

const VIEWS: { name: string; viewer: Viewer; draw: (frame: Frame, recent?: readonly Frame[]) => ReactNode }[] = [
  {
    name: "against the AI, with the tutorial's coach",
    viewer: "lio",
    draw: (frame, recent) => (
      <VsAiView
        snapshot={vsAi(frame, recent)}
        session={{} as VsAiSession}
        onNewGame={() => undefined}
        coach={<p data-testid="beside">Coach</p>}
        {...display}
      />
    ),
  },
  {
    name: "online",
    viewer: "lio",
    draw: (frame, recent) => (
      <OnlineGameView
        snapshot={online(frame, "mine", recent)}
        game={onlineGame}
        onBack={() => undefined}
        {...display}
      />
    ),
  },
  {
    name: "watching",
    viewer: "spectator",
    draw: (frame, recent) => (
      <WatchView snapshot={online(frame, "rival", recent)} replay={null} onBack={() => undefined} {...display} />
    ),
  },
  {
    name: "Test mode, with its bar",
    viewer: "lio",
    draw: (frame, recent) => <TestModeView snapshot={testMode(frame, recent)} session={{} as TestSession} />,
  },
];

const pageRoot = (): Element => screen.querySelector("main.game-page")!;
const look = () => ({
  page: pageRoot().getAttribute("data-theme"),
  game: screen.querySelector(".game")?.getAttribute("data-theme"),
});
const ERA_1 = { page: "terminal", game: "terminal" };
const ERA_2 = { page: "newsDesk", game: "newsDesk" };
const card = (): Element | null => screen.querySelector('[data-testid="scoring-card"]');
const total = (): Element | null => screen.querySelector('[data-testid="scoring-total"]');

/** Records the page root's theme before each change of it, from now until `stop`. */
function pageThemes(): { stop: () => (string | null)[] } {
  const seen: (string | null)[] = [];
  const note = (records: MutationRecord[]): void => records.forEach((r) => seen.push(r.oldValue));
  const watch = new MutationObserver(note);
  watch.observe(pageRoot(), { attributes: true, attributeFilter: ["data-theme"], attributeOldValue: true });
  return {
    stop: () => {
      note(watch.takeRecords());
      watch.disconnect();
      return seen;
    },
  };
}

describe.each(VIEWS)("the page during an era's scoring walk, $name (#785)", ({ viewer, draw }) => {
  it("wears the scored era with the game until Continue, even when a newer frame arrives", async () => {
    const before = openingFrame(viewer);
    await render(draw(before));
    expect(look()).toEqual(ERA_1);
    const scored = scoringFrame(before);
    await render(draw(scored));
    expect(card()).not.toBeNull();
    expect(look()).toEqual(ERA_1);
    const beside = screen.querySelector('[data-testid="beside"], .test-mode-bar');
    if (beside !== null) expect(beside.closest("[data-theme]")!.getAttribute("data-theme")).toBe("terminal");
    await render(draw(laterFrame(scored)));
    expect(look()).toEqual(ERA_1);
    await press("Show the total");
    expect(total()).not.toBeNull();
    expect(look()).toEqual(ERA_1);
    await press("Continue");
    expect(total()).toBeNull();
    expect(look()).toEqual(ERA_2);
  });

  it("still walks the scoring when its frame and a newer one reach the page in one render", async () => {
    const before = openingFrame(viewer);
    await render(draw(before, [before]));
    const scored = scoringFrame(before);
    const later = laterFrame(scored);
    await render(draw(later, [before, scored, later]));
    expect(card()).not.toBeNull();
    expect(look()).toEqual(ERA_1);
    await press("Show the total");
    await press("Continue");
    expect(card()).toBeNull();
    expect(look()).toEqual(ERA_2);
  });

  it("never puts the next era on the page when the walk opens, and changes once on Continue", async () => {
    const before = openingFrame(viewer);
    await render(draw(before));
    const opening = pageThemes();
    await render(draw(scoringFrame(before)));
    await press("Show the total");
    expect(opening.stop()).toEqual([]);
    const closing = pageThemes();
    await press("Continue");
    expect(closing.stop()).toEqual(["terminal"]);
    expect(look()).toEqual(ERA_2);
  });
});

describe("a watcher who steps back and then presses Last", () => {
  it("sees the newest frame at once, with no move stepped over played again", async () => {
    const before = openingFrame("spectator");
    const country = before.view.public.map!.countries[0]!.id;
    const placing: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 };
    const moved = { ...laterFrame(before), events: [placing] };
    const later = laterFrame(moved);
    const frames = [before, moved, later];
    const seen = frames.map((frame) => ({ frame, logCount: 0, era: frame.view.public.era ?? null }));
    await render(
      <MoveSpeedContext.Provider value={speedAt("normal")}>
        <WatchView
          snapshot={{ ...online(later, "rival", frames), seen }}
          replay={null}
          onBack={() => undefined}
          {...display}
        />
      </MoveSpeedContext.Provider>,
    );
    const line = (): Element | null => screen.querySelector('[data-testid="beat-line"]');
    await press("First");
    await press("Last");
    expect(line()).toBeNull();
    expect(card()).toBeNull();
  });
});

describe("a watcher who steps back during the walk (#785)", () => {
  it("leaves no held theme behind: the page wears the era of the move shown, and the newest frame's at Last", async () => {
    const before = openingFrame("spectator");
    const scored = scoringFrame(before);
    const seen = [before, scored].map((frame) => ({ frame, logCount: 0, era: frame.view.public.era ?? null }));
    const draw = (frame: Frame, count: number) => (
      <WatchView
        snapshot={{ ...online(frame, "rival"), seen: seen.slice(0, count) }}
        replay={null}
        onBack={() => undefined}
        {...display}
      />
    );
    await render(draw(before, 1));
    await render(draw(scored, 2));
    expect(card()).not.toBeNull();
    expect(look()).toEqual(ERA_1);
    await press("First");
    expect(card()).toBeNull();
    // Stepped back to the move before the era start, page and game alike wear that move's era (LiveWatch reports it).
    expect(look()).toEqual(ERA_1);
    // At Last the walk does not start again (a frame already seen never walks), and nothing held is left on the page.
    await press("Last");
    expect(card()).toBeNull();
    expect(look()).toEqual(ERA_2);
  });
});
