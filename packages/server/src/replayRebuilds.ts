// The replay function's rebuilds of a missing archive (#811), one per match at a time: requests for one match
// while its rebuild runs share that rebuild. A rebuild whose archive was stored is forgotten once it ends, since
// later requests read Storage. One whose store failed keeps its archive for `retryMs`, served from memory, and the
// first request after that builds and stores again; one that built nothing keeps that answer for as long. Per
// function instance only: the build is deterministic and a store overwrites the same object, so two instances
// building the same archive cost time and change nothing. Times come from `now`, never timers.
import type { ReplayArchive } from "@terminal-dusk/host";
import type { StoredArchive } from "./archive.ts";

/** How long a rebuild whose store failed, or that built nothing, is kept: 5 minutes, in ms. */
export const REBUILD_RETRY_MS = 5 * 60_000;
/** How many matches' rebuilds are kept at once; the oldest goes first. */
export const REBUILD_MAX_ENTRIES = 8;

export type ReplayRebuilds = {
  /** The match's archive, building and storing it with `build` unless a rebuild of it is running or kept. */
  run(matchId: string, build: () => Promise<StoredArchive>): Promise<ReplayArchive | null>;
};

type Entry = { promise: Promise<ReplayArchive | null>; keptUntil?: number };

export function createReplayRebuilds({
  now,
  retryMs = REBUILD_RETRY_MS,
  maxEntries = REBUILD_MAX_ENTRIES,
}: {
  now: () => number;
  retryMs?: number;
  maxEntries?: number;
}): ReplayRebuilds {
  const entries = new Map<string, Entry>();
  const start = (matchId: string, build: () => Promise<StoredArchive>): Entry => {
    const entry: Entry = { promise: Promise.resolve(null) };
    entry.promise = settle(build).then(({ archive, failure }) => {
      if (entries.get(matchId) !== entry) return archive;
      if (failure === null) entries.delete(matchId);
      else entry.keptUntil = now() + retryMs;
      return archive;
    });
    return entry;
  };
  return {
    run(matchId, build) {
      const kept = entries.get(matchId);
      if (kept !== undefined && (kept.keptUntil === undefined || now() < kept.keptUntil)) return kept.promise;
      entries.delete(matchId);
      while (entries.size >= maxEntries) entries.delete(entries.keys().next().value as string);
      const entry = start(matchId, build);
      entries.set(matchId, entry);
      return entry.promise;
    },
  };
}

/** The build's result; a build that throws or rejects built nothing. */
async function settle(build: () => Promise<StoredArchive>): Promise<StoredArchive> {
  try {
    return await build();
  } catch {
    return { archive: null, failure: "verifyFailed" };
  }
}
