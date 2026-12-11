// @vitest-environment happy-dom
// Watching an online game on the six-region map (#768): the watch screen draws the map of a watched game, live or
// finished, from the same game screen the players see; a game stored with no map still draws without one.
import type { Frame } from "@terminal-dusk/host";
import { firstDeckConfig, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import type { MatchConfig } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { pointsOf } from "../../displayText.ts";
import { toRecording } from "../../replay/recording.ts";
import type { ReplayRecording } from "../../replay/recording.ts";
import { playPastOpening } from "../../test/openingBid.ts";
import { testScreen } from "../../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { createLocalMatch } from "../../transport/localMatch.ts";
import type { OnlineGameSnapshot, SeenFrame } from "../onlineGame.ts";
import { WatchView } from "./WatchView.tsx";
import type { WatchReplay } from "./WatchView.tsx";

const { screen, render } = testScreen();
const base = {
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  points: pointsOf(firstDeckRuleset),
  onBack: () => undefined,
};

/**
 * A watched game as the spectator sees it: live, then finished by LIO resigning, with its replay recording. With
 * `dealt`, live is turn 1's first frame, after the opening (#1073), once the hands hold cards.
 */
async function watched(config: MatchConfig, dealt = false) {
  const made = createLocalMatch(firstDeckRuleset, config, "watch-seed", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  if (dealt) await playPastOpening(made.value);
  let latest: Frame | null = null;
  made.value.transportFor("spectator").subscribe((frame) => (latest = frame));
  const live: Frame = latest!;
  await made.value.transportFor("lio").resign();
  const over: Frame = latest!;
  return { live, over, recording: toRecording(made.value.archive()!) };
}

const snapshot = (frame: Frame, turn: OnlineGameSnapshot["turn"]): OnlineGameSnapshot => ({
  frame,
  log: [],
  era: "era-1",
  turn,
  deadline: null,
  refusal: null,
  signedOut: false,
});

const draw = (frame: Frame, turn: OnlineGameSnapshot["turn"], replay: WatchReplay) =>
  render(<WatchView snapshot={snapshot(frame, turn)} replay={replay} {...base} />);

const countriesDrawn = (): number => screen.querySelectorAll(".dm-view .dm-marker").length;

describe("WatchView on the six-region map (#768)", () => {
  it("draws the map of a live game on the map", async () => {
    const { live } = await watched(sixRegionMapConfig());
    await draw(live, "rival", null);
    expect(countriesDrawn()).toBe(42);
    expect(screen.textContent).toContain("Watching");
  });

  it("draws the map of a finished game with no replay to show", async () => {
    const { over } = await watched(sixRegionMapConfig());
    await draw(over, "over", "none");
    expect(countriesDrawn()).toBe(42);
    expect(screen.textContent).toContain("The replay is not available yet.");
  });

  it("draws the map in the replay of a finished game", async () => {
    const { over, recording } = await watched(sixRegionMapConfig());
    await draw(over, "over", recording satisfies ReplayRecording);
    expect(countriesDrawn()).toBe(42);
    expect(screen.querySelector('[aria-label="Replay controls"]')).not.toBeNull();
  });

  it("counts the moves so far in a live game, 'Move k of k' at the newest, and follows the newest as moves arrive (#780)", async () => {
    const { live } = await watched(sixRegionMapConfig());
    const move = (): string => screen.querySelector(".replay-move")?.textContent ?? "";
    await draw(live, "rival", null);
    expect(move()).toBe(`Move ${live.seq + 1} of ${live.seq + 1}`);
    await draw({ ...live, seq: live.seq + 3 }, "rival", null);
    expect(move()).toBe(`Move ${live.seq + 4} of ${live.seq + 4}`);
    expect(screen.querySelector('nav[aria-label="Replay controls"]')).not.toBeNull();
  });

  it("shows no hidden card in a live watched game: no Hands button, no hand, none of the hands' cards (#780)", async () => {
    const { live, recording } = await watched(sixRegionMapConfig(), true);
    await draw(live, "rival", null);
    expect(screen.querySelector('[data-pile="hands"]')).toBeNull();
    expect(screen.querySelector(".strip-chip")).toBeNull();
    const hidden = (["lio", "sae"] as const).flatMap((side) => recording.frames.at(-1)!.view.sides[side].hand);
    expect(hidden.length).toBeGreaterThan(0);
    const html = screen.innerHTML;
    for (const card of hidden) {
      expect(html).not.toMatch(new RegExp(`\\b${cardName(card)}\\b`));
      expect(html).not.toContain(`"${card}"`);
    }
  });

  it("draws no map for a game stored before the change, which has none", async () => {
    const { live } = await watched({ ...firstDeckConfig(), matchId: "old-1" });
    await draw(live, "rival", null);
    expect(countriesDrawn()).toBe(0);
    expect(screen.querySelector(".game-no-map")).not.toBeNull();
  });
});

describe("a watcher sees the end panels too (#822)", () => {
  it("shows the opening picks panel on the frame that reveals both opening cards", async () => {
    const { live } = await watched(sixRegionMapConfig());
    const pub = live.view.public;
    // The panel reads the picks from the reveal's event (#812), as a watcher's frame carries it.
    const revealed: Frame["events"][number] = {
      kind: "openingRevealed",
      visibility: "public",
      picks: [
        { card: "t9", by: "sae" },
        { card: "t3", by: "lio" },
      ],
    };
    const frame: Frame = {
      ...live,
      events: [revealed],
      view: { ...live.view, public: { ...pub, inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"] } },
    };
    await draw(frame, "rival", null);
    const panel = screen.querySelector('[data-testid="opening-panel"]');
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain("SAE's card resolves first.");
    expect(screen.querySelector('[data-testid="game-over-panel"]')).toBeNull();
  });

  it("shows no opening panel before the reveal", async () => {
    const { live } = await watched(sixRegionMapConfig());
    await draw(live, "rival", null);
    expect(screen.querySelector('[data-testid="opening-panel"]')).toBeNull();
  });

  it("shows the game over panel with Home only, and Home calls the watch screen's back", async () => {
    const { over } = await watched(sixRegionMapConfig());
    const onBack = vi.fn();
    await render(<WatchView snapshot={snapshot(over, "over")} replay="none" {...base} onBack={onBack} />);
    const panel = screen.querySelector('[data-testid="game-over-panel"]')!;
    expect(panel).not.toBeNull();
    const names = [...panel.querySelectorAll("button")].map((b) => b.textContent);
    expect(names).toEqual(["Home"]);
    await act(async () => panel.querySelector("button")!.click());
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("a live watched game steps through the moves it has seen (#780)", () => {
  const move = (): string => screen.querySelector(".replay-move")?.textContent ?? "";
  const names = ["First", "Back", "Play", "Forward", "Last"];
  // Each move has a log line of its own, and each seen frame has a board of its own (its turn number), so a view
  // that drew the wrong frame shows the wrong line and turn.
  const WORDS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"];
  const seenTo = (live: Frame, count: number): SeenFrame[] =>
    Array.from({ length: count }, (_, i) => ({
      frame: {
        ...live,
        seq: live.seq + i,
        view: { ...live.view, public: { ...live.view.public, turn: 20 + i } },
      },
      logCount: i + 1,
      era: null,
    }));
  const drawSeen = (seen: SeenFrame[], extra: Partial<OnlineGameSnapshot> = {}) =>
    render(
      <WatchView
        snapshot={{ ...snapshot(seen.at(-1)!.frame, "rival"), log: WORDS.slice(0, seen.length), seen, ...extra }}
        replay={null}
        {...base}
      />,
    );
  /** The log lines the screen shows now; the banner shows the newest line of the viewed move. */
  const words = (): string[] => WORDS.filter((w) => screen.textContent!.includes(w));
  const newest = (): string | undefined => words().at(-1);
  // The menu has a Back of its own, so the step controls are looked up inside their own landmark.
  const button = (name: string): HTMLButtonElement | undefined =>
    [...screen.querySelectorAll<HTMLButtonElement>('nav[aria-label="Replay controls"] button')].find(
      (b) => b.textContent === name,
    );
  const press = async (name: string): Promise<void> => {
    expect(button(name), `a control named "${name}"`).toBeDefined();
    await act(async () => button(name)!.click());
  };
  const disabled = (name: string): boolean => button(name)!.disabled;

  it("shows First, Back, Play, Forward and Last, and 'Move k of N' with N the moves so far", async () => {
    const { live } = await watched(sixRegionMapConfig());
    await drawSeen(seenTo(live, 4));
    expect(screen.querySelector('nav[aria-label="Replay controls"]')).not.toBeNull();
    for (const name of names) expect(button(name), name).toBeDefined();
    expect(move()).toBe(`Move ${live.seq + 4} of ${live.seq + 4}`);
    expect(disabled("Last")).toBe(true);
    expect(disabled("Back")).toBe(false);
  });

  it("steps Back and Forward, and Last returns to the newest", async () => {
    const { live } = await watched(sixRegionMapConfig());
    await drawSeen(seenTo(live, 4));
    expect(newest()).toBe("delta");
    await press("Back");
    await press("Back");
    expect(move()).toBe(`Move ${live.seq + 2} of ${live.seq + 4}`);
    expect(newest()).toBe("bravo");
    expect(words()).not.toContain("charlie");
    await press("Forward");
    expect(move()).toBe(`Move ${live.seq + 3} of ${live.seq + 4}`);
    await press("First");
    expect(move()).toBe(`Move ${live.seq + 1} of ${live.seq + 4}`);
    expect(disabled("Back")).toBe(true);
    expect(newest()).toBe("alpha");
    await press("Last");
    expect(move()).toBe(`Move ${live.seq + 4} of ${live.seq + 4}`);
    expect(newest()).toBe("delta");
  });

  it("follows the newest while at the newest, and keeps the viewed step when stepped back", async () => {
    const { live } = await watched(sixRegionMapConfig());
    await drawSeen(seenTo(live, 3));
    expect(newest()).toBe("charlie");
    await drawSeen(seenTo(live, 4));
    expect(move()).toBe(`Move ${live.seq + 4} of ${live.seq + 4}`);
    expect(newest()).toBe("delta");
    await press("Back");
    await drawSeen(seenTo(live, 5));
    expect(move()).toBe(`Move ${live.seq + 3} of ${live.seq + 5}`);
    expect(newest()).toBe("charlie");
    expect(words()).not.toContain("echo");
    await press("Last");
    expect(move()).toBe(`Move ${live.seq + 5} of ${live.seq + 5}`);
    expect(newest()).toBe("echo");
    await drawSeen(seenTo(live, 6));
    expect(move()).toBe(`Move ${live.seq + 6} of ${live.seq + 6}`);
    expect(newest()).toBe("foxtrot");
  });

  it("Play steps forward on a fake clock and stops at the newest; Pause stops it", async () => {
    vi.useFakeTimers();
    try {
      const { live } = await watched(sixRegionMapConfig());
      await drawSeen(seenTo(live, 4));
      await press("First");
      await press("Play");
      expect(button("Pause")).toBeDefined();
      await act(async () => vi.advanceTimersByTime(1500));
      expect(move()).toBe(`Move ${live.seq + 2} of ${live.seq + 4}`);
      await press("Pause");
      await act(async () => vi.advanceTimersByTime(5000));
      expect(move()).toBe(`Move ${live.seq + 2} of ${live.seq + 4}`);
      await press("Play");
      await act(async () => vi.advanceTimersByTime(5000));
      expect(move()).toBe(`Move ${live.seq + 4} of ${live.seq + 4}`);
      expect(button("Play")).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows no hidden card while stepping back", async () => {
    const { live, recording } = await watched(sixRegionMapConfig());
    await drawSeen(seenTo(live, 3));
    await press("Back");
    const html = screen.innerHTML;
    for (const card of (["lio", "sae"] as const).flatMap((side) => recording.frames[0]!.view.sides[side].hand)) {
      expect(html).not.toMatch(new RegExp(String.raw`\b${cardName(card)}\b`));
      expect(html).not.toContain(`"${card}"`);
    }
  });
});
