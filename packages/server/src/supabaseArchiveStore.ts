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
  /** `matchId` is null for a step about no one match (`list`, `remove`). */
  constructor(step: "put" | "get" | "list" | "remove", matchId: string | null, reason: string) {
    const which = matchId === null ? "" : " for match " + matchId;
    super(`Replay ${step} failed${which}: ${reason}.`);
    this.name = "ArchiveStorageError";
  }
}

/** How many file names one `list` call asks Storage for, and how many one `remove` call deletes (#862). */
export const LIST_PAGE = 1000;
export const REMOVE_BATCH = 1000;

const SUFFIX = archiveFileName("");

/** The match id of an archive's file name, or null for any other name (a folder, a stray file). */
const matchIdOf = (name: unknown): string | null =>
  typeof name === "string" && name.endsWith(SUFFIX) && name.length > SUFFIX.length
    ? name.slice(0, -SUFFIX.length)
    : null;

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

  /**
   * Every archive's match id, from the bucket's top level, page by page in name order until an empty page: Storage may
   * give fewer names than asked for, so a short page is not the end. Only names are read, never a file. A run that
   * deletes while this one lists can shift later pages, so a name may be missed then: never a wrong one, and that run
   * or the next day's deletes it.
   */
  async list(): Promise<string[]> {
    const ids: string[] = [];
    let offset = 0;
    for (;;) {
      const page = await this.#page(offset); // NOSONAR: await in a loop, each page starts where the last ended
      if (page.length === 0) return ids;
      offset += page.length;
      for (const entry of page) {
        const id = matchIdOf(entry.name);
        if (id !== null) ids.push(id);
      }
    }
  }

  /** Deletes the matches' files, at most REMOVE_BATCH per call. Storage does not fail on a file already gone. */
  async remove(matchIds: readonly string[]): Promise<void> {
    for (let start = 0; start < matchIds.length; start += REMOVE_BATCH) {
      const names = matchIds.slice(start, start + REMOVE_BATCH).map(archiveFileName);
      let answer;
      try {
        answer = await this.#db.storage.from(REPLAY_BUCKET).remove(names); // NOSONAR: await in a loop, one batch at a time
      } catch {
        throw new ArchiveStorageError("remove", null, "Storage did not answer");
      }
      if (answer.error) throw new ArchiveStorageError("remove", null, reasonOf(answer.error));
    }
  }

  async #page(offset: number): Promise<{ name?: unknown }[]> {
    let answer;
    try {
      answer = await this.#db.storage
        .from(REPLAY_BUCKET)
        .list("", { limit: LIST_PAGE, offset, sortBy: { column: "name", order: "asc" } });
    } catch {
      throw new ArchiveStorageError("list", null, "Storage did not answer");
    }
    const { data, error } = answer as { data: { name?: unknown }[] | null; error: unknown };
    if (error) throw new ArchiveStorageError("list", null, reasonOf(error));
    return data ?? [];
  }
}
