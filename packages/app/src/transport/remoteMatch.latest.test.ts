// The remote transport's latestFrame: a read of the caller's newest frame for checking a refused answer, which gives
// the frame to no subscriber (the next poll does).
import { describe, expect, it } from "vitest";
import { nextMove, rig, settle, watch } from "./test/remoteGame.ts";

describe("createRemoteMatch: latestFrame", () => {
  it("reads the caller's newest frame now and gives it to no subscriber", async () => {
    const r = rig();
    const t = r.transportAs("alice");
    const watched = watch(t);
    await settle();
    expect(watched.frames.map((f) => f.seq)).toEqual([0]);
    r.fake.commit(nextMove(r.fake.current()).submission);
    const latest = await t.latestFrame();
    expect(latest?.seq).toBe(1);
    expect(latest?.viewer).toBe("lio");
    await settle();
    expect(watched.frames.map((f) => f.seq)).toEqual([0]);
    // The next poll still gives the subscriber the new frame.
    r.timers.fire();
    await settle();
    expect(watched.frames.map((f) => f.seq)).toEqual([0, 1]);
  });

  it("gives null when the read fails, rather than throwing", async () => {
    const r = rig();
    const t = r.transportAs("alice");
    r.fake.failNext("throw");
    await expect(t.latestFrame()).resolves.toBeNull();
  });
});
