// P9: the deadline line counts down while the game is open.
import { describe, expect, it } from "vitest";
import { DAY, HOUR, started, page } from "./test/onlineGameViewKit.tsx";
import { DEADLINE_TICK_MS } from "./onlineGame.ts";
import { NOW, clockWith } from "./test/onlineRig.ts";
import { settle } from "../transport/test/remoteGame.ts";

describe("the deadline countdown", () => {
  it("re-stamps the deadline's time as the clock moves, so the line changes", async () => {
    const r = await started("alice", clockWith({ lio: NOW + 2 * HOUR + 1_000, sae: null }));
    expect(page(r.game.getSnapshot())).toContain("2 hours left");
    expect(r.clockTimers.waiting()).toEqual([DEADLINE_TICK_MS]);
    r.time.now = NOW + HOUR + 2_000;
    r.clockTimers.fire();
    await settle();
    expect(r.game.getSnapshot().deadline?.now).toBe(NOW + HOUR + 2_000);
    expect(page(r.game.getSnapshot())).toContain("less than an hour left");
    expect(r.clockTimers.waiting()).toEqual([DEADLINE_TICK_MS]);
    r.time.now = NOW + DAY;
    r.clockTimers.fire();
    expect(page(r.game.getSnapshot())).toContain("time is up");
  });

  it("stops counting when the game is closed, and with no deadline never starts", async () => {
    const none = await started();
    expect(none.clockTimers.waiting()).toEqual([]);
    const r = await started("alice", clockWith({ lio: NOW + DAY, sae: null }));
    r.game.close();
    expect(r.clockTimers.waiting()).toEqual([]);
  });
});
