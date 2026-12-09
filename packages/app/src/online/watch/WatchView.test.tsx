// The watch screen drawn from real snapshots of a watched game: read-only board, spectator wording, and a
// finished game handing over to its replay.
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GamePage } from "../../game/GamePage.tsx";
import { gameScreenIn } from "../../game/test/gameScreenIn.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { settle } from "../../transport/test/remoteGame.ts";
import { onlineRig } from "../test/onlineRig.ts";
import { ReplayScreen } from "../../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../../replay/recording.ts";
import { replayFor } from "./WatchScreen.tsx";
import { WatchView } from "./WatchView.tsx";
import { watchText } from "./watchText.ts";
import type { OnlineGameSnapshot } from "../onlineGame.ts";

const base = { label: cardName, question: cardQuestion, affiliation: cardAffiliation, onBack: () => undefined };

async function snapshots() {
  const r = onlineRig("carol");
  await settle();
  const live = r.game.getSnapshot();
  r.fake.commit({ player: "bob", resign: true });
  r.timers.fire();
  await settle();
  return { live, over: r.game.getSnapshot() };
}

describe("WatchView", () => {
  it("says who is being waited for and gives the board no way to answer", async () => {
    const { live } = await snapshots();
    expect(watchText(live)).toMatch(/^Waiting for /);
    const tree = WatchView({ snapshot: live, replay: null, ...base });
    const screen = gameScreenIn(tree);
    expect(screen).not.toBeNull();
    expect(screen!.props.onAnswer).toBeUndefined();
    expect(renderToString(tree)).toContain("Watching");
  });

  it("gives the board the points it is handed (#768)", async () => {
    const { live } = await snapshots();
    const points = () => 3;
    const tree = WatchView({ snapshot: live, replay: null, points, ...base });
    expect(gameScreenIn(tree)!.props.points).toBe(points);
  });

  it("names the winner by side, never 'You won'", async () => {
    const { over } = await snapshots();
    expect(over.turn).toBe("over");
    const text = watchText(over);
    expect(text).toMatch(/^Game over/);
    expect(text).not.toMatch(/You/);
  });

  it("loading shows only the header", () => {
    const loading: OnlineGameSnapshot = {
      frame: null,
      log: [],
      era: null,
      turn: "loading",
      deadline: null,
      refusal: null,
      signedOut: false,
    };
    const tree = WatchView({ snapshot: loading, replay: null, ...base });
    expect(gameScreenIn(tree)).toBeNull();
    expect(watchText(loading)).toBe("Loading the game");
  });

  it("a finished game shows the final board and says the replay is not ready when there is none", async () => {
    const { over } = await snapshots();
    const out = renderToString(WatchView({ snapshot: over, replay: "none", ...base }));
    expect(out).toContain("The replay is not available yet.");
  });

  it("a finished game whose replay has expired keeps the final board and says so (#811, criterion 17)", async () => {
    const { over } = await snapshots();
    const out = renderToString(WatchView({ snapshot: over, replay: "expired", ...base }));
    expect(out).toContain("Replays are kept for 5 days after the game ends. This one has expired.");
    expect(out).not.toContain("The replay is not available yet.");
  });

  it("a finished game with a recording hands over to the replay screen", async () => {
    const { over } = await snapshots();
    const recording: ReplayRecording = {
      matchId: "match-1",
      seedHash: "h",
      status: over.frame!.view.public.status,
      frames: [],
    };
    const tree = WatchView({ snapshot: over, replay: recording, ...base }) as ReactElement;
    expect(tree.type).toBe(ReplayScreen);
  });

  it("a live game ignores a replay and still shows the live board", async () => {
    const { live } = await snapshots();
    const tree = WatchView({ snapshot: live, replay: "none", ...base }) as ReactElement;
    expect(tree.type).toBe(GamePage);
    expect(gameScreenIn(tree)).not.toBeNull();
  });
});

describe("replayFor", () => {
  const recording = {
    matchId: "m",
    seedHash: "h",
    status: { kind: "active" },
    frames: [],
  } as unknown as ReplayRecording;
  it("gives the loaded recording", async () => {
    expect(await replayFor(() => Promise.resolve(recording), "m")).toBe(recording);
  });
  it("gives expired when the loader says the replay has expired", async () => {
    expect(await replayFor(() => Promise.resolve("expired"), "m")).toBe("expired");
  });
  it("gives none when there is no loader, nothing found, or the load fails", async () => {
    expect(await replayFor(undefined, "m")).toBe("none");
    expect(await replayFor(() => Promise.resolve(null), "m")).toBe("none");
    expect(await replayFor(() => Promise.reject(new Error("down")), "m")).toBe("none");
  });
});
