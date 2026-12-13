// P3: once an answer is sent the answer controls stay locked until the next frame arrives or the send fails.
import { describe, expect, it } from "vitest";
import { nextMove, settle } from "../transport/test/remoteGame.ts";
import { play, poll } from "./test/onlineRig.ts";
import { started, shown } from "./test/onlineGameViewKit.tsx";

const submits = (sent: string[]): number => sent.filter((u) => u.endsWith("/functions/v1/submit")).length;

describe("the answer lock", () => {
  it("a second tap after an accepted answer sends nothing, and the controls stay locked until the next frame", async () => {
    const r = await started();
    const { args } = nextMove(r.fake.current());
    await r.game.answer(args.value);
    expect(submits(r.sent)).toBe(1);
    expect(r.game.getSnapshot().answering).toBe(true);
    expect(shown(r.game.getSnapshot(), r.game)!.props.onAnswer).toBeUndefined();
    await r.game.answer(args.value); // the second tap, before the poll delivers the next frame
    expect(submits(r.sent)).toBe(1);
    expect(r.game.getSnapshot().refusal).toBeNull();
    await poll(r);
    expect(r.game.getSnapshot().answering).toBe(false);
  });

  it("unlocks when the send fails, so the player can try again", async () => {
    const r = await started();
    const { args } = nextMove(r.fake.current());
    r.hang(true);
    const sending = r.game.answer(args.value);
    await settle();
    expect(r.game.getSnapshot().answering).toBe(true);
    r.clockTimers.fire(); // the request time-out
    await sending;
    expect(r.game.getSnapshot().refusal?.code).toBe("networkError");
    expect(r.game.getSnapshot().answering).toBe(false);
    r.hang(false);
    await r.game.answer(args.value);
    expect(r.game.getSnapshot().refusal).toBeNull();
    expect(submits(r.sent)).toBe(2);
  });

  it("the next move of the game is unlocked again after the frame arrives", async () => {
    const r = await started();
    await play(r);
    expect(r.game.getSnapshot().answering).toBe(false);
  });
});
