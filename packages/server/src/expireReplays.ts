// The replay clean-up (docs/architecture.md, Decision 5; #811 criterion 18, #862): once a day the expire-replays
// Edge Function deletes the stored replay of every match whose game ended more than 5 days ago (owner's decision,
// 2 Dec 2026) and is not among the last 5 of a player who owns the Full Game (27 Dec 2026), by the same two checks the
// `replay` function refuses with. It starts from the bucket's file names, reads only match and entitlement rows, never a file and never `match_secret`, and deletes nothing but
// replay files. A file whose match is still active, or has no row, is kept: it is never guessed at. Running it twice,
// also at once, is safe: removing a file already gone is no error.
import { replayExpired } from "./archive.ts";
import type { ArchiveStore } from "./archiveStore.ts";
import type { ReplayEnd, ReplayEndStore } from "./replayEndStore.ts";

/** Every status the clean-up gives a stored file, in the order its reply and log line list them. */
export const EXPIRE_REPLAY_STATUSES = ["deleted", "kept", "noMatch"] as const;
export type ExpireReplayStatus = (typeof EXPIRE_REPLAY_STATUSES)[number];
export type ExpireReplayResult = { matchId: string; status: ExpireReplayStatus };

/** How many match ids are looked up at once. */
const LOOKUP_BATCH = 100;

/**
 * Lists every stored replay, looks up when each match ended and which old ones an owner keeps, then deletes the expired ones in one go. What it decided
 * for each file comes back; nothing is deleted before every lookup has answered, so a failing store deletes nothing.
 */
export async function expireReplays(
  archives: ArchiveStore,
  ends: ReplayEndStore,
  now: number,
): Promise<ExpireReplayResult[]> {
  const ids = await archives.list();
  const endOf = new Map<string, ReplayEnd>();
  for (let start = 0; start < ids.length; start += LOOKUP_BATCH) {
    const batch = ids.slice(start, start + LOOKUP_BATCH);
    for (const end of await ends.ended(batch)) endOf.set(end.matchId, end); // NOSONAR: await in a loop, one batch at a time
  }
  const old = [...endOf.values()].filter((end) => end.over && replayExpired(end, now)).map((end) => end.matchId);
  const expiring = new Set(old);
  for (let start = 0; start < old.length; start += LOOKUP_BATCH) {
    const batch = old.slice(start, start + LOOKUP_BATCH);
    for (const matchId of await ends.keptForOwners(batch)) expiring.delete(matchId); // NOSONAR: await in a loop, one batch at a time
  }
  const results = ids.map((matchId): ExpireReplayResult => {
    if (!endOf.has(matchId)) return { matchId, status: "noMatch" };
    return { matchId, status: expiring.has(matchId) ? "deleted" : "kept" };
  });
  const expired = results.filter((r) => r.status === "deleted").map((r) => r.matchId);
  if (expired.length > 0) await archives.remove(expired);
  return results;
}

/** The clean-up's one log line: the count of each status, then the deleted match ids. Nothing else. */
export function expireReplaysLine(results: readonly ExpireReplayResult[]): string {
  const counts = EXPIRE_REPLAY_STATUSES.map((s) => `${s}=${results.filter((r) => r.status === s).length}`);
  const deleted = results.filter((r) => r.status === "deleted").map((r) => r.matchId);
  return `expire-replays ${counts.join(" ")} matches=${JSON.stringify(deleted)}`;
}
