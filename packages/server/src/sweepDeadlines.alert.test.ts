// The deadline sweep queues the turn alert of a stand-in step, like `submit` does for a played move (#1169).
import { describe, expect, it } from "vitest";
import { MemoryNotifyStore, TURN_ALERT_DELAY_MS } from "./notifyStore.ts";
import { MemoryStore } from "./store.ts";
import { sweepDeadlines } from "./sweepDeadlines.ts";
import { DAY, insertSaeLate, rulesetFor } from "./test/deadlines.ts";
import { NOW } from "./test/match.ts";

describe("sweepDeadlines: turn alerts of a stand-in step", () => {
  it("queues the other player's turn alert once, at the stand-in step's seq, and never SAE's", async () => {
    const store = new MemoryStore();
    const notify = new MemoryNotifyStore();
    await insertSaeLate(store, "m1", "defaultAnswer", NOW);
    const due = NOW + DAY;
    expect(await sweepDeadlines(store, rulesetFor, due, undefined, notify)).toEqual([
      { matchId: "m1", status: "answered" },
    ]);
    const seq = store.stored("m1")!.record.seq;
    expect(await notify.due(due + TURN_ALERT_DELAY_MS)).toEqual([
      { matchId: "m1", player: "alice", seq, queuedAt: due, waitingSeq: seq },
    ]);
    // A second run at the same time finds nothing due, so it queues nothing more.
    expect(await sweepDeadlines(store, rulesetFor, due, undefined, notify)).toEqual([]);
    expect(await notify.due(due + TURN_ALERT_DELAY_MS)).toHaveLength(1);
  });

  it("a grace extension queues no alert", async () => {
    const store = new MemoryStore();
    const notify = new MemoryNotifyStore();
    await insertSaeLate(store, "m1", "graceThenLoss", NOW);
    expect(await sweepDeadlines(store, rulesetFor, NOW + DAY, undefined, notify)).toEqual([
      { matchId: "m1", status: "extended" },
    ]);
    expect(await notify.due(NOW + 10 * DAY)).toEqual([]);
  });

  it("a failing queue changes no result", async () => {
    const store = new MemoryStore();
    await insertSaeLate(store, "m1", "defaultAnswer", NOW);
    const broken = Object.assign(new MemoryNotifyStore(), { queue: () => Promise.reject(new Error("down")) });
    expect(await sweepDeadlines(store, rulesetFor, NOW + DAY, undefined, broken)).toEqual([
      { matchId: "m1", status: "answered" },
    ]);
  });
});
