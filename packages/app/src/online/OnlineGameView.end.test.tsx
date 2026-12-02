// The online game's end (#779): its board gets the game over panel, whose New game closes the session and goes back
// to the lobby, the Play online screen.
import { describe, expect, it } from "vitest";
import { gameScreenIn } from "../game/test/gameScreenIn.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { settle } from "../transport/test/remoteGame.ts";
import { OnlineGameView } from "./OnlineGameView.tsx";
import { clockWith, onlineRig, poll } from "./test/onlineRig.ts";

describe("the game over panel (#779)", () => {
  it("gives the board a New game that closes the session and goes back to the lobby, Play online", async () => {
    const r = onlineRig("alice", { clock: clockWith({ lio: null, sae: null }) });
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    let closed = 0;
    let back = 0;
    const board = gameScreenIn(
      OnlineGameView({
        snapshot: r.game.getSnapshot(),
        game: { answer: r.game.answer, close: () => closed++ },
        label: cardName,
        question: cardQuestion,
        affiliation: cardAffiliation,
        onBack: () => back++,
      }),
    );
    expect(board?.props.endPanels).toBeDefined();
    board?.props.endPanels?.onNewGame?.();
    expect([closed, back]).toEqual([1, 1]);
    // No home callback given: no Home button, and no replay either (online has no archive to read yet).
    expect(board?.props.endPanels?.onHome).toBeUndefined();
    expect(board?.props.endPanels?.onReplay).toBeUndefined();
  });

  it("gives the board See the replay only when it is handed onReplay (#811, criterion 12)", async () => {
    const r = onlineRig("alice", { clock: clockWith({ lio: null, sae: null }) });
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    const onReplay = () => undefined;
    const board = gameScreenIn(
      OnlineGameView({
        snapshot: r.game.getSnapshot(),
        game: null,
        label: cardName,
        question: cardQuestion,
        affiliation: cardAffiliation,
        onBack: () => undefined,
        onReplay,
      }),
    );
    expect(board?.props.endPanels?.onReplay).toBe(onReplay);
  });

  it("gives Home when the screen has a home, closing the session first", async () => {
    const r = onlineRig("alice", { clock: clockWith({ lio: null, sae: null }) });
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    const calls: string[] = [];
    const board = gameScreenIn(
      OnlineGameView({
        snapshot: r.game.getSnapshot(),
        game: { answer: r.game.answer, close: () => calls.push("close") },
        label: cardName,
        question: cardQuestion,
        affiliation: cardAffiliation,
        onBack: () => calls.push("back"),
        onHome: () => calls.push("home"),
      }),
    );
    board?.props.endPanels?.onHome?.();
    expect(calls).toEqual(["close", "home"]);
  });
});
