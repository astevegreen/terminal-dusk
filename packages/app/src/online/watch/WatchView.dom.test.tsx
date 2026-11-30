// @vitest-environment happy-dom
// Watching an online game on the six-region map (#768): the watch screen draws the map of a watched game, live or
// finished, from the same game screen the players see; a game stored with no map still draws without one.
import type { Frame } from "@terminal-dusk/host";
import { firstDeckConfig, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import type { MatchConfig } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { pointsOf } from "../../displayText.ts";
import { toRecording } from "../../replay/recording.ts";
import type { ReplayRecording } from "../../replay/recording.ts";
import { testScreen } from "../../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { createLocalMatch } from "../../transport/localMatch.ts";
import type { OnlineGameSnapshot } from "../onlineGame.ts";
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

/** A watched game as the spectator sees it: live, then finished by LIO resigning, with its replay recording. */
async function watched(config: MatchConfig) {
  const made = createLocalMatch(firstDeckRuleset, config, "watch-seed", () => 0);
  if (!made.ok) throw new Error(made.error.code);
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

  it("draws no map for a game stored before the change, which has none", async () => {
    const { live } = await watched({ ...firstDeckConfig(), matchId: "old-1" });
    await draw(live, "rival", null);
    expect(countriesDrawn()).toBe(0);
    expect(screen.querySelector(".game-no-map")).not.toBeNull();
  });
});
