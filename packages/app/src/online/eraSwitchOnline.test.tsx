// @vitest-environment happy-dom
// A live era start while watching or playing online (#785): what the end-to-end build cannot reach without the local
// stack. When the next frame brings the eraStarted event, the page and the game screen switch to the new era's theme
// together, in the same render, and keep the same elements: the map, the status strip and the deadline ring are not
// drawn afresh, so nothing on screen jumps or restarts. The theme follows the frame's era (eraTheme.ts), never a
// comparison of two frames. A watcher stepped back across an era start sees the older era's theme on the page too
// (LiveWatch reports it, pageTheme.ts), so the newer theme's rules never reach into the older game.
import type { Frame } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import type { Viewer } from "@terminal-dusk/engine";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { OnlineGameSnapshot, SeenFrame } from "./onlineGame.ts";
import { OnlineGameView } from "./OnlineGameView.tsx";
import { WatchView } from "./watch/WatchView.tsx";

const { screen, render } = testScreen();
const display = {
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  points: pointsOf(firstDeckRuleset),
  onBack: () => undefined,
};
const NOW = 1_800_000_000_000;
const RINGS = {
  lio: { at: NOW + 48 * 3_600_000, days: 3 as const },
  sae: { at: NOW + 48 * 3_600_000, days: 3 as const },
};

/** The opening frame of a six-region game, as `viewer` sees it. */
function openingFrame(viewer: Viewer): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "era-switch", () => NOW);
  if (!made.ok) throw new Error(made.error.code);
  let latest: Frame | null = null;
  made.value.transportFor(viewer).subscribe((frame) => (latest = frame));
  return latest!;
}

/** The same frame one step on, with `era` started: the eraStarted event and the era it shows. */
const started = (frame: Frame, era: string): Frame => ({
  ...frame,
  seq: frame.seq + 1,
  events: [{ kind: "eraStarted", visibility: "public", era, cardsAdded: 4 }],
  view: { ...frame.view, public: { ...frame.view.public, era } },
});

const snapshotOf = (frame: Frame, turn: OnlineGameSnapshot["turn"]): OnlineGameSnapshot => ({
  frame,
  log: [],
  era: frame.view.public.era ?? "era-1",
  turn,
  deadline: null,
  rings: RINGS,
  refusal: null,
  signedOut: false,
});

/** The page's theme and the game screen's, and the elements that must stay the same ones across the change. */
const look = () => ({
  page: screen.querySelector("main.game-page")?.getAttribute("data-theme"),
  game: screen.querySelector(".game")?.getAttribute("data-theme"),
});
const kept = () => ({
  game: screen.querySelector(".game"),
  map: screen.querySelector(".dm-view"),
  strip: screen.querySelector(".game-top"),
  rings: [...screen.querySelectorAll(".game-top .side-ring")],
});

describe("a live era start while watching (#785)", () => {
  it("switches the page and the game screen to the new era's theme at once, keeping the same map and strip", async () => {
    const live = openingFrame("spectator");
    await render(<WatchView snapshot={snapshotOf(live, "rival")} replay={null} {...display} />);
    expect(look()).toEqual({ page: "terminal", game: "terminal" });
    const before = kept();
    expect(before.map).not.toBeNull();

    await render(<WatchView snapshot={snapshotOf(started(live, "era-2"), "rival")} replay={null} {...display} />);
    expect(look()).toEqual({ page: "newsDesk", game: "newsDesk" });
    expect(kept().strip).toBe(before.strip);
    expect(kept().map).toBe(before.map);
    expect(kept().game).toBe(before.game);
  });
});

describe("a watcher stepping back across an era start (#785)", () => {
  /** The watch screen having seen the opening frame in Era 1 and then the start of `era`, the newest. */
  function acrossAnEra(era: string) {
    const live = openingFrame("spectator");
    const next = started(live, era);
    const seen: SeenFrame[] = [
      { frame: live, logCount: 0, era: null },
      { frame: next, logCount: 0, era },
    ];
    return <WatchView snapshot={{ ...snapshotOf(next, "rival"), seen }} replay={null} {...display} />;
  }
  const step = async (name: string): Promise<void> => {
    const control = [...screen.querySelectorAll<HTMLButtonElement>('nav[aria-label="Replay controls"] button')].find(
      (b) => b.textContent === name,
    );
    expect(control, `a control named "${name}"`).toBeDefined();
    await act(async () => control!.click());
  };

  it("wears the older era's theme on the page as well as the game while stepped back, and the newest's again at Last", async () => {
    await render(acrossAnEra("era-2"));
    expect(look()).toEqual({ page: "newsDesk", game: "newsDesk" });
    await step("Back");
    expect(look()).toEqual({ page: "terminal", game: "terminal" });
    await step("Last");
    expect(look()).toEqual({ page: "newsDesk", game: "newsDesk" });
  });

  it("keeps the stepped-back move's theme when a newer move arrives", async () => {
    await render(acrossAnEra("era-3"));
    await step("First");
    expect(look()).toEqual({ page: "terminal", game: "terminal" });
    const live = openingFrame("spectator");
    const third = started(started(live, "era-3"), "era-3");
    const seen: SeenFrame[] = [
      { frame: live, logCount: 0, era: null },
      { frame: started(live, "era-3"), logCount: 0, era: "era-3" },
      { frame: third, logCount: 0, era: "era-3" },
    ];
    await render(<WatchView snapshot={{ ...snapshotOf(third, "rival"), seen }} replay={null} {...display} />);
    expect(look()).toEqual({ page: "terminal", game: "terminal" });
  });
});

describe("a live era start while playing online (#785)", () => {
  const game = { answer: () => Promise.resolve(), close: () => undefined };
  it("switches both themes at once and keeps the deadline rings round the sides to move, the same elements", async () => {
    const mine = openingFrame("lio");
    await render(<OnlineGameView snapshot={snapshotOf(mine, "mine")} game={game} {...display} />);
    expect(look()).toEqual({ page: "terminal", game: "terminal" });
    const before = kept();
    // The opening pick is made by both sides at once, so both are to move and both have a ring.
    expect(before.rings).toHaveLength(2);

    await render(<OnlineGameView snapshot={snapshotOf(started(mine, "era-3"), "mine")} game={game} {...display} />);
    expect(look()).toEqual({ page: "dashboard", game: "dashboard" });
    const after = kept();
    expect(after.game).toBe(before.game);
    expect(after.map).toBe(before.map);
    expect(after.strip).toBe(before.strip);
    expect(after.rings).toHaveLength(2);
    after.rings.forEach((ring, i) => expect(ring).toBe(before.rings[i]));
  });
});
