// The deadline rings an online game publishes (#771): one for each side to move with a deadline, from the same clock
// read as the deadline line.
import { describe, expect, it } from "vitest";
import { settle } from "../transport/test/remoteGame.ts";
import { clockWith, onlineRig, play, poll } from "./test/onlineRig.ts";

const BOTH = clockWith({ lio: 111_000, sae: 222_000 });

describe("createOnlineGame: the deadline rings", () => {
  it("has a ring for each side during the turn's opening pick, with the match's deadline length", async () => {
    const r = onlineRig("alice", { clock: BOTH });
    await settle();
    expect(r.game.getSnapshot().frame?.view.public.pending.map((d) => d.side)).toEqual(["lio", "sae"]);
    expect(r.game.getSnapshot().rings).toEqual({ lio: { at: 111_000, days: 3 }, sae: { at: 222_000, days: 3 } });
  });

  it("drops the ring of a side once it has answered its part of the opening pick", async () => {
    const r = onlineRig("alice", { clock: BOTH });
    await settle();
    await play(r);
    const pending = r.game.getSnapshot().frame?.view.public.pending.map((d) => d.side) ?? [];
    expect(pending).toHaveLength(1);
    expect(Object.keys(r.game.getSnapshot().rings ?? {})).toEqual(pending);
  });

  it("leaves out a side whose deadline is not set", async () => {
    const r = onlineRig("alice", { clock: clockWith({ lio: null, sae: 222_000 }) });
    await settle();
    expect(r.game.getSnapshot().rings).toEqual({ sae: { at: 222_000, days: 3 } });
  });

  it("has none without a clock, and none once the game is over", async () => {
    const none = onlineRig("alice", { clock: null });
    await settle();
    expect(none.game.getSnapshot().rings).toEqual({});
    const r = onlineRig("alice", { clock: BOTH });
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    expect(r.game.getSnapshot().turn).toBe("over");
    expect(r.game.getSnapshot().rings).toEqual({});
  });
});
