// Test helpers for the replay archive (#811): a match in an in-memory store played to its end through `submit`,
// with an archive store, and archive stores that fail on purpose.
import type { MatchRecord, MatchSecret } from "@terminal-dusk/host";
import type { ArchiveStore } from "../archiveStore.ts";
import { MemoryArchiveStore } from "../archiveStore.ts";
import type { MemoryStore } from "../store.ts";
import { submit } from "../submit.ts";
import type { SubmitDeps, SubmitOutcome } from "../submit.ts";
import { bodyFor, MATCH, nextSide, NOW, setup } from "./match.ts";

export type FinishedWorld = {
  store: MemoryStore;
  archives: MemoryArchiveStore;
  deps: SubmitDeps;
  /** The record and secret saved by the finishing step. */
  record: MatchRecord;
  secret: MatchSecret;
  /** The finishing call's outcome. */
  last: SubmitOutcome;
};

/** "match-1" between alice and bob with a memory archive store (or `archives` when given), not yet played. */
export function replayWorld(archives?: ArchiveStore): {
  store: MemoryStore;
  memoryArchives: MemoryArchiveStore;
  deps: SubmitDeps;
} {
  const { store, deps } = setup();
  const memoryArchives = new MemoryArchiveStore();
  return { store, memoryArchives, deps: { ...deps, archives: archives ?? memoryArchives } };
}

/**
 * Plays "match-1" to its end through `submit`: every waiting side gives its first legal answer, or LIO resigns at
 * once when `how` is "resign". Each call is one millisecond after the last, from NOW + 1.
 */
export async function finishedMatch(how: "play" | "resign", archives?: ArchiveStore): Promise<FinishedWorld> {
  const { store, memoryArchives, deps } = replayWorld(archives);
  let now = NOW;
  let last: SubmitOutcome | null = null;
  // Each answer reads the state the previous one saved, so the awaits in this loop are sequential on purpose.
  for (;;) {
    const { record, secret } = (await store.load(MATCH))!;
    if (record.status.kind !== "active") {
      if (last === null) throw new Error("the match ended without a call");
      return { store, archives: memoryArchives, deps, record, secret, last };
    }
    if (how === "resign") {
      last = await submit(deps, { matchId: MATCH, player: "alice", body: { resign: true }, now: ++now }); // NOSONAR: await in a loop, sequential on purpose
    } else {
      const side = nextSide(secret);
      const body = bodyFor(record.seq, secret, side);
      last = await submit(deps, { matchId: MATCH, player: record.players[side], body, now: ++now }); // NOSONAR: await in a loop, sequential on purpose
    }
    if (!last.ok) throw new Error(`submit refused: ${last.error.code}`);
  }
}

/** An archive store whose every call throws at once (`throws`) or rejects (`rejects`). */
export function brokenArchives(how: "throws" | "rejects"): ArchiveStore & { calls: number } {
  const fail = (): Promise<never> => {
    store.calls += 1;
    if (how === "throws") throw new Error("archive store down");
    return Promise.reject(new Error("archive store down"));
  };
  const store = { calls: 0, put: fail, get: fail, list: fail, remove: fail };
  return store;
}
