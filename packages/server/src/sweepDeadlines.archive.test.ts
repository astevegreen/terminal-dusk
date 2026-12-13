// The deadline sweep writes the replay archive when its step ends the game (#811, criterion 1): a loss on time and a
// stand-in that finishes the game do; an extension and a stand-in step that leaves the game going do not.
import { pendingFor } from "@terminal-dusk/engine";
import type { RulesetId } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { MemoryArchiveStore } from "./archiveStore.ts";
import { MemoryStore } from "./store.ts";
import { submit } from "./submit.ts";
import { sweepDeadlines } from "./sweepDeadlines.ts";
import type { SweepResult } from "./sweepDeadlines.ts";
import { DAY, insertSaeLate, rulesetFor } from "./test/deadlines.ts";
import { bodyFor, NOW } from "./test/match.ts";
import { brokenArchives } from "./test/replays.ts";

const submitDeps = (store: MemoryStore) => ({
  store,
  ruleset: (id: RulesetId) => rulesetFor(id) ?? undefined,
  notify: undefined,
  archives: undefined,
});

describe("criterion 1: the deadline sweep stores the archive of a game it ends", () => {
  it("a loss on time writes the archive, whose last frame is over", async () => {
    const store = new MemoryStore();
    const archives = new MemoryArchiveStore();
    await insertSaeLate(store, "m1", "lossOnTime", NOW);
    expect(await sweepDeadlines(store, rulesetFor, NOW + DAY, archives, undefined)).toEqual([
      { matchId: "m1", status: "timedOut" },
    ]);
    const { secret } = store.stored("m1")!;
    const archive = (await archives.get("m1"))!;
    expect(archive.frames).toHaveLength(secret.log.length + 1);
    expect(archive.frames.at(-1)!.view.public.status.kind).toBe("over");
  });

  it("a stand-in whose answers finish the game writes the archive; its earlier answered steps write none", async () => {
    const store = new MemoryStore();
    const archives = new MemoryArchiveStore();
    await insertSaeLate(store, "m1", "defaultAnswer", NOW);
    let now = NOW + 1;
    let last: SweepResult[] | null = null;
    let steps = 0;
    while (store.stored("m1")!.record.status.kind === "active") {
      steps += 1;
      expect(steps).toBeLessThan(2_000);
      const { record, secret } = store.stored("m1")!;
      const saeDue = record.clock!.deadlines.sae;
      if (pendingFor(secret.state, "lio") !== null && (saeDue === null || saeDue > now)) {
        now += 1;
        const body = bodyFor(record.seq, secret, "lio");
        expect((await submit(submitDeps(store), { matchId: "m1", player: "alice", body, now })).ok).toBe(true);
        last = null;
      } else {
        now = Math.max(now, saeDue ?? now);
        last = await sweepDeadlines(store, rulesetFor, now, archives, undefined);
        if (last[0]?.status === "answered") expect(archives.has("m1")).toBe(false);
      }
    }
    expect(last).toEqual([{ matchId: "m1", status: "timedOut" }]);
    expect(archives.puts).toBe(1);
    expect((await archives.get("m1"))!.frames).toHaveLength(store.stored("m1")!.secret.log.length + 1);
  });

  it("a grace extension writes none", async () => {
    const store = new MemoryStore();
    const archives = new MemoryArchiveStore();
    await insertSaeLate(store, "m1", "graceThenLoss", NOW);
    expect(await sweepDeadlines(store, rulesetFor, NOW + DAY, archives, undefined)).toEqual([
      { matchId: "m1", status: "extended" },
    ]);
    expect(archives.puts).toBe(0);
  });

  it("an answered stand-in step that leaves the game going writes none", async () => {
    const store = new MemoryStore();
    const archives = new MemoryArchiveStore();
    await insertSaeLate(store, "m1", "defaultAnswer", NOW);
    expect(await sweepDeadlines(store, rulesetFor, NOW + DAY, archives, undefined)).toEqual([
      { matchId: "m1", status: "answered" },
    ]);
    expect(archives.puts).toBe(0);
  });

  it("an archive store that fails leaves the loss on time saved and the result unchanged", async () => {
    const store = new MemoryStore();
    await insertSaeLate(store, "m1", "lossOnTime", NOW);
    const results = await sweepDeadlines(store, rulesetFor, NOW + DAY, brokenArchives("throws"), undefined);
    expect(results).toEqual([{ matchId: "m1", status: "timedOut" }]);
    expect(store.stored("m1")!.record.status.kind).toBe("over");
  });
});
