// Finalize's replay step (docs/architecture.md, Decisions 3 and 5; #811): when a game ends, the server re-runs it
// with `hostArchive` from the record and secret it just saved and stores the archive, one omniscient frame per step.
// Clients get only `servedReplay`'s four fields, never the seed, setup, move log or players. Replays are kept for
// 5 days after the game ends (owner's decision, 2 Dec 2026), and a Full Game owner's last 5 for as long as they own it
// (27 Dec 2026, replayEndStore.ts keptForOwners); past that they are never rebuilt.
import type { Ruleset } from "@terminal-dusk/engine";
import { hostArchive, REPLAY_KEEP_MS } from "@terminal-dusk/host";
import type { MatchRecord, MatchSecret, PlayerId, ReplayArchive } from "@terminal-dusk/host";
import type { ArchiveStore } from "./archiveStore.ts";

/** How long a finished game's replay is kept and served (host replayKeep.ts, shared with the app's Replays list). */
export { REPLAY_KEEP_MS };

/**
 * Whether the 5 days a finished match's replay is kept for everyone have passed at `now`. The game's end is the record's `updatedAt` (the match row's
 * `updated_at`): the finishing step sets it, and nothing changes it after the game is over (deleting an account
 * nulls only a player column, #744). Exactly 5 days is still kept. The `replay` function and the daily clean-up (expireReplays.ts) both ask this, so they agree.
 */
export function replayExpired(ended: Pick<MatchRecord, "updatedAt">, now: number): boolean {
  return now - ended.updatedAt > REPLAY_KEEP_MS;
}

/**
 * Who may see a finished match's replay (owner's decision 1, 2 Dec 2026): its two players, and anyone with the
 * game's watch link (`?watch=<matchId>`), signed in or not. The watch link is the match id, so every caller who
 * names a finished match may, players or not; the check stays one named place for a later, stricter policy.
 * `caller` is null when signed out.
 */
export function mayReadReplay(caller: PlayerId | null, record: MatchRecord): boolean {
  const isPlayer = caller !== null && (record.players.lio === caller || record.players.sae === caller);
  const hasWatchLink = record.matchId.length > 0;
  return isPlayer || hasWatchLink;
}

/** What a client may hold of an archive (packages/app/src/replay/recording.ts): exactly these four fields. */
export type ServedReplay = Pick<ReplayArchive, "matchId" | "seedHash" | "status" | "frames">;

/** The four served fields of an archive, and nothing else. */
export const servedReplay = (archive: ReplayArchive): ServedReplay => ({
  matchId: archive.matchId,
  seedHash: archive.seedHash,
  status: archive.status,
  frames: archive.frames,
});

export type ArchiveFailure = "gameNotOver" | "verifyFailed" | "storageFailed";
/**
 * What `buildAndStore` did: the archive it built (null when it could not build one) and the failure, or null
 * when the archive was stored. A `storageFailed` archive was built but not stored.
 */
export type StoredArchive = { archive: ReplayArchive | null; failure: ArchiveFailure | null };

/**
 * Builds the match's archive and stores it. Nothing is stored for an active match (`gameNotOver`) or an archive
 * that does not check out (`verifyFailed`); a store that throws or rejects gives `storageFailed`. Never throws,
 * and no failure carries the seed or anything else from the secret.
 */
export async function buildAndStore(
  archives: ArchiveStore,
  ruleset: Ruleset,
  record: MatchRecord,
  secret: MatchSecret,
): Promise<StoredArchive> {
  let built: ReturnType<typeof hostArchive>;
  try {
    built = hostArchive(ruleset, record, secret);
  } catch {
    return { archive: null, failure: "verifyFailed" };
  }
  if (!built.ok) {
    return { archive: null, failure: built.error.code === "gameNotOver" ? "gameNotOver" : "verifyFailed" };
  }
  try {
    await archives.put(record.matchId, built.value);
  } catch {
    return { archive: built.value, failure: "storageFailed" };
  }
  return { archive: built.value, failure: null };
}

/**
 * The finishing step's archive write, for `submit` and the deadline sweep: the failure's code, or null when it was
 * stored (or `archives` is undefined, in tests that want none). Never throws.
 */
export async function writeArchive(
  archives: ArchiveStore | undefined,
  ruleset: Ruleset,
  record: MatchRecord,
  secret: MatchSecret,
): Promise<ArchiveFailure | null> {
  if (archives === undefined) return null;
  return (await buildAndStore(archives, ruleset, record, secret)).failure;
}
