// Each screen hands the game screen its turn cues (#771): an online game and a watched game give it their deadline
// rings until the game is over; a replay turns the home-box pulse and the waiting line off.
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { OnlineGameView } from "../online/OnlineGameView.tsx";
import type { OnlineGameSnapshot } from "../online/onlineGame.ts";
import { clockWith, onlineRig } from "../online/test/onlineRig.ts";
import { WatchView } from "../online/watch/WatchView.tsx";
import { ReplayView } from "../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../replay/recording.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { settle } from "../transport/test/remoteGame.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";

const base = { label: cardName, question: cardQuestion, affiliation: cardAffiliation, onBack: () => undefined };

function gameScreenIn(node: ReactNode): ReactElement<GameScreenProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = gameScreenIn(child);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  if (node.type === GameScreen) return node as ReactElement<GameScreenProps>;
  return gameScreenIn((node.props as { children?: ReactNode }).children);
}

/** A live game's snapshot as `player` sees it, with both deadlines set, and the same game once it is over. */
async function snapshots(player: string): Promise<{ live: OnlineGameSnapshot; over: OnlineGameSnapshot }> {
  const r = onlineRig(player, { clock: clockWith({ lio: 111_000, sae: 222_000 }) });
  await settle();
  const live = r.game.getSnapshot();
  r.fake.commit({ player: "bob", resign: true });
  r.timers.fire();
  await settle();
  return { live, over: r.game.getSnapshot() };
}

describe("an online game hands its deadline rings to the game screen", () => {
  it("gives the player's board the rings of the sides to move, and none once the game is over", async () => {
    const { live, over } = await snapshots("alice");
    expect(live.rings).toEqual({ lio: { at: 111_000, days: 3 }, sae: { at: 222_000, days: 3 } });
    const board = (snapshot: OnlineGameSnapshot) => gameScreenIn(OnlineGameView({ snapshot, game: null, ...base }));
    expect(board(live)!.props.deadlines).toBe(live.rings);
    expect(board(over)!.props.deadlines).toBeUndefined();
  });

  it("gives a watched game's board the rings too, and none once it is over", async () => {
    const { live, over } = await snapshots("carol");
    const board = (snapshot: OnlineGameSnapshot) => gameScreenIn(WatchView({ snapshot, replay: null, ...base }));
    expect(board(live)!.props.deadlines).toBe(live.rings);
    expect(board(over)!.props.deadlines).toBeUndefined();
  });
});

describe("a replay turns the turn cues off", () => {
  let recording: ReplayRecording;
  beforeAll(async () => {
    const standIn = standInAi();
    const session = createVsAiSession({
      human: "lio",
      gameSeed: "turn-cues-replay",
      aiSeed: 5,
      clock: () => 1_700_000_000_000,
      makeAi: standIn.makeAi,
    });
    await playOut(session, standIn);
    const finished = session.replay();
    if (!finished) throw new Error("the fixture game did not leave a replay");
    recording = finished;
  });

  it("draws every step with no home-box pulse and no waiting line, and no deadline ring", () => {
    const steps = [0, Math.floor(recording.frames.length / 2), recording.frames.length - 1];
    for (const index of steps) {
      const tree = ReplayView({ recording, ...base, onClose: () => undefined, index, onGo: () => undefined });
      const board = gameScreenIn(tree);
      expect(board, `step ${index}`).not.toBeNull();
      expect(board!.props.turnCues).toBe(false);
      expect(board!.props.deadlines).toBeUndefined();
    }
  });
});
