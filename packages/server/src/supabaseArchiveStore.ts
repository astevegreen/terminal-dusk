// The Supabase side of the replay archive port (#811): one gzipped JSON file per finished match in the private
// `replays` Storage bucket (supabase/migrations/20261202000000_replay_bucket.sql). It runs only with a client made
// with the service role key: the bucket has no policy for any client. No error it throws carries the file.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReplayArchive } from "@terminal-dusk/host";
import type { ArchiveStore } from "./archiveStore.ts";
import { archiveFileName } from "./archiveStore.ts";
import { gunzipJson, gzipJson } from "./gzipJson.ts";

/** The bucket the archives live in. */
export const REPLAY_BUCKET = "replays";

/**
 * A replay storage failure. Its message names only the step, the match id and Storage's error code, so it can be
 * logged: never Storage's own message, nor the archive.
 */
export class ArchiveStorageError extends Error {
  constructor(step: "put" | "get", matchId: string, reason: string) {
    super(`Replay ${step} failed for match ${matchId}: ${reason}.`);
    this.name = "ArchiveStorageError";
  }
}

/** The fields of a Storage error read here; versions of the client name the status differently. */
type StorageErrorLike = {
  status?: unknown;
  statusCode?: unknown;
  error?: unknown;
  message?: unknown;
  originalError?: { status?: unknown };
};

/** Whether a download error means "no such file" (Storage answers 400 with statusCode "404", or 404). */
export function isNotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const e = error as StorageErrorLike;
  if (e.status === 404 || e.statusCode === "404" || e.statusCode === 404 || e.originalError?.status === 404)
    return true;
  return [e.error, e.message].some((text) => typeof text === "string" && /not[\s_]?found/i.test(text));
}

const reasonOf = (error: unknown): string => {
  const e = (typeof error === "object" && error !== null ? error : {}) as StorageErrorLike;
  const code = [e.statusCode, e.status].find((c) => typeof c === "string" || typeof c === "number");
  return code === undefined ? "Storage did not answer" : `Storage error ${String(code)}`;
};

/** The bytes of a downloaded file (a Blob in both Node and Deno). */
type Downloaded = { arrayBuffer(): Promise<ArrayBuffer> };

/** An `ArchiveStore` over the `replays` bucket. */
export class SupabaseArchiveStore implements ArchiveStore {
  readonly #db: SupabaseClient;

  /** `db` must be made with the service role key. */
  constructor(db: SupabaseClient) {
    this.#db = db;
  }

  /** Uploads the gzipped archive, replacing any file already there (two writers leave the same content). */
  async put(matchId: string, archive: ReplayArchive): Promise<void> {
    const bytes = await gzipJson(archive);
    let answer;
    try {
      answer = await this.#db.storage
        .from(REPLAY_BUCKET)
        .upload(archiveFileName(matchId), bytes, { upsert: true, contentType: "application/gzip" });
    } catch {
      throw new ArchiveStorageError("put", matchId, "Storage did not answer");
    }
    if (answer.error) throw new ArchiveStorageError("put", matchId, reasonOf(answer.error));
  }

  /** Downloads and unzips the archive; null when there is no file. A file that does not unzip to JSON throws. */
  async get(matchId: string): Promise<ReplayArchive | null> {
    let answer;
    try {
      answer = await this.#db.storage.from(REPLAY_BUCKET).download(archiveFileName(matchId));
    } catch {
      throw new ArchiveStorageError("get", matchId, "Storage did not answer");
    }
    const { data, error } = answer as { data: Downloaded | null; error: unknown };
    if (error) {
      if (isNotFound(error)) return null;
      throw new ArchiveStorageError("get", matchId, reasonOf(error));
    }
    if (data === null) return null;
    try {
      return (await gunzipJson(new Uint8Array(await data.arrayBuffer()))) as ReplayArchive;
    } catch {
      throw new ArchiveStorageError("get", matchId, "the stored file is not a gzipped archive");
    }
  }
}
