// The replay clean-up on the in-memory stores (#811 criterion 18, #862): it deletes the stored replay of every match
// that ended more than 5 days ago, keeps the rest, never reads a file, deletes nothing else, and is safe to run twice,
// also at once. The same job on the real bucket and table is expireReplays.stack.test.ts.
import { describe, expect, it } from "vitest";
import { REPLAY_KEEP_MS } from "./archive.ts";
import type { ArchiveStore } from "./archiveStore.ts";
import { MemoryArchiveStore } from "./archiveStore.ts";
import { MemoryEntitlementStore } from "./entitlementStore.ts";
import { EXPIRE_REPLAY_STATUSES, expireReplays, expireReplaysLine } from "./expireReplays.ts";
import { MemoryStore } from "./store.ts";
import { stubArchive } from "./test/contracts/archiveStore.ts";
import { overAt } from "./test/contracts/replayEndStore.ts";
import { created } from "./test/match.ts";
import { writeOf } from "./test/stack.ts";

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;

/** A world with a stored replay for each named match, ended at the given time (or still active, or with no row). */
async function world(matches: Record<string, number | "active" | "noRow">, owners: string[] = []) {
  const owned = owners.map((player) => ({ player, platform: "web" as const, source: "test" }));
  const entitlements = new MemoryEntitlementStore(owned);
  const store = new MemoryStore(entitlements);
  const archives = new MemoryArchiveStore();
  for (const [id, end] of Object.entries(matches)) {
    if (end === "active") store.insert(id, writeOf(created(id)));
    else if (end !== "noRow") store.insert(id, overAt(created(id), end));
    await archives.put(id, stubArchive(id));
  }
  return { store, archives, entitlements };
}

/** An archive store that counts calls and refuses to give a file's contents. */
function watched(inner: MemoryArchiveStore) {
  const calls = { get: 0, put: 0, removed: [] as string[][] };
  const store: ArchiveStore = {
    list: () => inner.list(),
    remove: (ids) => {
      calls.removed.push([...ids]);
      return inner.remove(ids);
    },
    get: () => {
      calls.get += 1;
      return Promise.reject(new Error("the clean-up must never read a file"));
    },
    put: () => {
      calls.put += 1;
      return Promise.reject(new Error("the clean-up must never write a file"));
    },
  };
  return { store, calls };
}

const statusOf = (results: { matchId: string; status: string }[], id: string): string | undefined =>
  results.find((r) => r.matchId === id)?.status;

describe("expireReplays (criterion 18)", () => {
  it("deletes a 6-day-old replay and keeps a 4-day-old one", async () => {
    const { store, archives } = await world({ old: NOW - 6 * DAY, young: NOW - 4 * DAY });
    const results = await expireReplays(archives, store, NOW);
    expect(statusOf(results, "old")).toBe("deleted");
    expect(statusOf(results, "young")).toBe("kept");
    expect(archives.has("old")).toBe(false);
    expect(archives.has("young")).toBe(true);
  });

  it("agrees with the replay function's limit: 5 days less a minute and exactly 5 days are kept, 5 days and a minute deleted", async () => {
    const { store, archives } = await world({
      under: NOW - REPLAY_KEEP_MS + MINUTE,
      exact: NOW - REPLAY_KEEP_MS,
      over: NOW - REPLAY_KEEP_MS - MINUTE,
    });
    await expireReplays(archives, store, NOW);
    expect([archives.has("under"), archives.has("exact"), archives.has("over")]).toEqual([true, true, false]);
  });

  it("keeps the replay of an active match and a file with no match row, however old", async () => {
    const { store, archives } = await world({ active: "active", orphan: "noRow" });
    const results = await expireReplays(archives, store, NOW + 365 * DAY);
    expect(statusOf(results, "active")).toBe("kept");
    expect(statusOf(results, "orphan")).toBe("noMatch");
    expect(archives.has("active")).toBe(true);
    expect(archives.has("orphan")).toBe(true);
  });

  it("deletes nothing but the replay files: the match rows stay as they were", async () => {
    const { store, archives } = await world({ old: NOW - 6 * DAY });
    const before = store.stored("old");
    const rowsBefore = await store.rows("old");
    await expireReplays(archives, store, NOW);
    expect(store.stored("old")).toEqual(before);
    expect(await store.rows("old")).toEqual(rowsBefore);
  });

  it("never reads or writes a file's contents, and removes only the expired ids", async () => {
    const { store, archives } = await world({ old: NOW - 6 * DAY, young: NOW - DAY });
    const w = watched(archives);
    await expireReplays(w.store, store, NOW);
    expect(w.calls.get).toBe(0);
    expect(w.calls.put).toBe(0);
    expect(w.calls.removed).toEqual([["old"]]);
  });

  it("makes no remove call when nothing has expired", async () => {
    const { store, archives } = await world({ young: NOW - DAY });
    const w = watched(archives);
    expect(await expireReplays(w.store, store, NOW)).toEqual([{ matchId: "young", status: "kept" }]);
    expect(w.calls.removed).toEqual([]);
  });

  it("is safe to run twice, and twice at once: the second run finds nothing more to delete", async () => {
    const { store, archives } = await world({ a: NOW - 6 * DAY, b: NOW - 7 * DAY, c: NOW - DAY });
    const [first, second] = await Promise.all([
      expireReplays(archives, store, NOW),
      expireReplays(archives, store, NOW),
    ]);
    expect(first.filter((r) => r.status === "deleted")).toHaveLength(2);
    expect(second.every((r) => r.status !== "noMatch")).toBe(true);
    const again = await expireReplays(archives, store, NOW);
    expect(again).toEqual([{ matchId: "c", status: "kept" }]);
    expect(await archives.list()).toEqual(["c"]);
  });

  it("looks up many matches in groups, and deletes every expired one", async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `m-${String(i).padStart(3, "0")}`);
    const { store, archives } = await world(Object.fromEntries(ids.map((id) => [id, NOW - 6 * DAY])));
    const asked: number[] = [];
    const ends = {
      ended: (batch: readonly string[]) => (asked.push(batch.length), store.ended(batch)),
      keptForOwners: (batch: readonly string[]) => (asked.push(batch.length), store.keptForOwners(batch)),
    };
    const results = await expireReplays(archives, ends, NOW);
    expect(results.filter((r) => r.status === "deleted")).toHaveLength(250);
    expect(Math.max(...asked)).toBeLessThanOrEqual(100);
    expect(await archives.list()).toEqual([]);
  });

  it("a failing store rejects, deleting nothing, whichever lookup fails", async () => {
    const { archives } = await world({ old: NOW - 6 * DAY });
    const { store } = await world({ old: NOW - 6 * DAY });
    const down = () => Promise.reject(new Error("database down"));
    for (const ends of [
      { ended: down, keptForOwners: down },
      { ended: (ids: readonly string[]) => store.ended(ids), keptForOwners: down },
    ]) {
      await expect(expireReplays(archives, ends, NOW)).rejects.toThrow();
      expect(archives.has("old")).toBe(true);
    }
  });

  it("keeps the last 5 replays of a player who owns the Full Game, however old, and deletes the ones before", async () => {
    const ends = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`g${n}`, NOW - (100 - n) * DAY]));
    const { store, archives, entitlements } = await world(ends, ["alice"]);
    await expireReplays(archives, store, NOW);
    expect(await archives.list()).toEqual(["g3", "g4", "g5", "g6", "g7"]);
    // The Full Game taken back (a refund): the next run deletes them.
    await entitlements.revokeAll("alice");
    await expireReplays(archives, store, NOW);
    expect(await archives.list()).toEqual([]);
  });

  it("asks who keeps a replay only for the ones past 5 days", async () => {
    const { store, archives } = await world({ old: NOW - 6 * DAY, young: NOW - DAY, active: "active" });
    const asked: string[][] = [];
    const ends = {
      ended: (ids: readonly string[]) => store.ended(ids),
      keptForOwners: (ids: readonly string[]) => (asked.push([...ids]), store.keptForOwners(ids)),
    };
    await expireReplays(archives, ends, NOW);
    expect(asked).toEqual([["old"]]);
  });
});

describe("expireReplaysLine: what the clean-up logs", () => {
  it("gives the count of each status, then the deleted match ids, and nothing else", () => {
    const line = expireReplaysLine([
      { matchId: "old-1", status: "deleted" },
      { matchId: "young", status: "kept" },
      { matchId: "orphan", status: "noMatch" },
      { matchId: "old-2", status: "deleted" },
    ]);
    expect(line).toBe('expire-replays deleted=2 kept=1 noMatch=1 matches=["old-1","old-2"]');
    expect(EXPIRE_REPLAY_STATUSES).toEqual(["deleted", "kept", "noMatch"]);
  });
});
