// @vitest-environment happy-dom
// During an era's scoring walk the whole page wears the era being scored, not the game screen alone (#785): the theme
// files style everything inside an element that wears their theme, so a page in the next era would reach into the held
// game, and what the page draws beside the game (the tutorial coach, the Test mode bar) would change too soon. Checked
// in each live view: against the AI, online, watching and Test mode. The strip's words are in
// scoringWalkEra.dom.test.tsx.
import type { GameEvent, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { act } from "react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import type { OnlineGameSnapshot } from "../online/onlineGame.ts";
import { OnlineGameView } from "../online/OnlineGameView.tsx";
import { WatchView } from "../online/watch/WatchView.tsx";
import { MoveSpeedContext } from "./movePlayer/SpeedControl.tsx";
import { speedAt } from "./movePlayer/test/moveFixture.tsx";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import type { Snapshot, TestSession } from "../testMode/session.ts";
import { TestModeView } from "../testMode/TestModeScreen.tsx";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { VsAiSession, VsAiSnapshot } from "../vsAi/session.ts";
import { VsAiView } from "../vsAi/VsAiScreen.tsx";

const { screen, render, press } = testScreen();
const display = {
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  points: pointsOf(firstDeckRuleset),
};

/** The opening frame of a six-region game in Era 1, as `viewer` sees it. */
function openingFrame(viewer: Viewer): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "walk-page", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  let latest: Frame | null = null;
  made.value.transportFor(viewer).subscribe((frame) => (latest = frame));
  return latest!;
}

/** The next frame: Era 1 scores one region, and the engine is already in Era 2. */
function scoringFrame(before: Frame): Frame {
  const pub = before.view.public;
  const events: GameEvent[] = [
    { kind: "regionScored", visibility: "public", region: pub.map!.regions[0]!.id, lio: 3, sae: 1 },
    { kind: "scoreChanged", visibility: "public", from: 0, to: -2 },
    { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 4 },
  ];
  return { ...before, seq: before.seq + 1, events, view: { ...before.view, public: { ...pub, era: "era-2" } } };
}
const laterFrame = (before: Frame): Frame => ({ ...before, seq: before.seq + 1, events: [] });

const online = (frame: Frame, turn: OnlineGameSnapshot["turn"], recent?: readonly Frame[]): OnlineGameSnapshot => ({
  frame,
  ...(recent === undefined ? {} : { recent }),
  log: [],
  era: frame.view.public.era ?? null,
  turn,
  deadline: null,
  rings: { lio: { at: 48 * 3_600_000, days: 3 }, sae: { at: 48 * 3_600_000, days: 3 } },
  refusal: null,
  signedOut: false,
});
const onlineGame = { answer: () => Promise.resolve(), close: () => undefined };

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

describe("what the online and watch menus say during an era's scoring walk (#785 follow-up)", () => {
  const HOUR = 3_600_000;
  /** `frame` with `side`'s decision the only one pending. */
  const waitingOn = (frame: Frame, side: "lio" | "sae"): Frame => {
    const pub = frame.view.public;
    const decision = { ...(pub.pending[0] ?? frame.decision!), side };
    return { ...frame, view: { ...frame.view, public: { ...pub, pending: [decision] } } };
  };
  const deadline = (side: "lio" | "sae", hours: number) =>
    ({ side, at: hours * HOUR, rule: "graceThenLoss", days: 3, graceLeft: true, now: 0 }) as const;
  const menuText = (): string => screen.querySelector(".game-menu-body")?.textContent ?? "";
  const detail = (): string | null => screen.querySelector('[data-testid="deadline-detail"]')?.textContent ?? null;

  it("online: the turn, the deadline and the Details deadline keep the step before the scoring until Continue", async () => {
    const before = openingFrame("lio");
    const draw = (snapshot: OnlineGameSnapshot) => (
      <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
    );
    await render(draw({ ...online(before, "mine"), deadline: deadline("lio", 5) }));
    expect(menuText()).toContain("Your move");
    expect(menuText()).toContain("5 hours left");
    const scored = waitingOn(scoringFrame(before), "sae");
    await render(draw({ ...online(scored, "rival"), deadline: { ...deadline("sae", 9), now: HOUR } }));
    expect(card()).not.toBeNull();
    expect(menuText()).toContain("Your move");
    expect(menuText()).not.toContain("Waiting for SAE");
    // The time left still counts from the newest read.
    expect(menuText()).toContain("4 hours left");
    expect(detail()).toContain("Your deadline");
    await press("Show the total");
    await press("Continue");
    expect(menuText()).toContain("Waiting for SAE");
    expect(menuText()).toContain("8 hours left");
    expect(detail()).toContain("SAE's deadline");
  });

  /** The sides whose emblem wears a deadline ring. */
  const ringed = (): string[] =>
    [...screen.querySelectorAll(".side-mark")]
      .filter((mark) => mark.querySelector(".side-ring") !== null)
      .map((mark) => mark.getAttribute("data-side") ?? "");

  it("online: no deadline ring shows the next decision's side until Continue", async () => {
    const before = waitingOn(openingFrame("lio"), "lio");
    const draw = (snapshot: OnlineGameSnapshot) => (
      <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
    );
    await render(draw(online(before, "mine")));
    expect(ringed()).toEqual(["lio"]);
    const scored = waitingOn(scoringFrame(before), "sae");
    await render(draw(online(scored, "rival")));
    expect(card()).not.toBeNull();
    expect(ringed()).not.toContain("sae");
    await press("Show the total");
    expect(ringed()).not.toContain("sae");
    await press("Continue");
    expect(ringed()).toEqual(["sae"]);
  });

  it("online: while SAE's move plays the menu keeps the step before it, then catches up", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const before = openingFrame("lio");
      const settings = speedAt("normal");
      const draw = (snapshot: OnlineGameSnapshot) => (
        <MoveSpeedContext.Provider value={settings}>
          <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
        </MoveSpeedContext.Provider>
      );
      await render(draw({ ...online(before, "rival"), deadline: deadline("sae", 5) }));
      const country = before.view.public.map!.countries[0]!.id;
      const moved: Frame = {
        ...laterFrame(before),
        events: [{ kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 }],
      };
      await render(draw({ ...online(moved, "mine"), deadline: deadline("lio", 9) }));
      expect(screen.querySelector('[data-testid="beat-line"]')).not.toBeNull();
      expect(menuText()).not.toContain("Your move");
      expect(detail()).toContain("SAE's deadline");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(screen.querySelector('[data-testid="beat-line"]')).toBeNull();
      expect(menuText()).toContain("Your move");
      expect(detail()).toContain("Your deadline");
    } finally {
      vi.useRealTimers();
    }
  });

  it("online: while SAE's move plays no deadline ring shows the next decision's side, then it does", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const settings = speedAt("normal");
      const draw = (snapshot: OnlineGameSnapshot) => (
        <MoveSpeedContext.Provider value={settings}>
          <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
        </MoveSpeedContext.Provider>
      );
      const before = waitingOn(openingFrame("lio"), "sae");
      await render(draw(online(before, "rival")));
      expect(ringed()).toEqual(["sae"]);
      const country = before.view.public.map!.countries[0]!.id;
      const placing: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 };
      const moved = waitingOn({ ...laterFrame(before), events: [placing] }, "lio");
      await render(draw(online(moved, "mine")));
      expect(screen.querySelector('[data-testid="beat-line"]')).not.toBeNull();
      expect(ringed()).not.toContain("lio");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(screen.querySelector('[data-testid="beat-line"]')).toBeNull();
      expect(ringed()).toEqual(["lio"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("watching: the waiting line keeps the step before the scoring until Continue", async () => {
    const before = waitingOn(openingFrame("spectator"), "lio");
    const draw = (frame: Frame) => (
      <WatchView snapshot={online(frame, "rival")} replay={null} onBack={() => undefined} {...display} />
    );
    await render(draw(before));
    expect(menuText()).toContain("Waiting for LIO");
    await render(draw(waitingOn(scoringFrame(before), "sae")));
    expect(card()).not.toBeNull();
    expect(menuText()).toContain("Waiting for LIO");
    await press("Show the total");
    await press("Continue");
    expect(menuText()).toContain("Waiting for SAE");
  });
});
