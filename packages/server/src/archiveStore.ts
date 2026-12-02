// The replay archive's storage port (docs/architecture.md, Decisions 3 and 5; #811), and an in-memory store for
// tests. A finished match's archive is one file, `<matchId>.json.gz`, in the private `replays` bucket
// (supabaseArchiveStore.ts). It holds the seed, setup and move log, so only server code reads it.
import type { ReplayArchive } from "@terminal-dusk/host";
import { later } from "./later.ts";

/** Where replay archives live. */
export interface ArchiveStore {
  /** Stores the match's archive, replacing any stored before (archives are rebuilt identically, so this is safe). */
  put(matchId: string, archive: ReplayArchive): Promise<void>;
  /** The match's stored archive, or null when none is stored. */
  get(matchId: string): Promise<ReplayArchive | null>;
  /** The match id of every stored archive, read from the file names alone: no file is opened (#862). */
  list(): Promise<string[]>;
  /** Deletes the named matches' archives. A match with none stored is no error, so removing twice is safe (#862). */
  remove(matchIds: readonly string[]): Promise<void>;
}

/** The file name of a match's archive in the bucket. */
export const archiveFileName = (matchId: string): string => `${matchId}.json.gz`;

/** An `ArchiveStore` held in memory, as JSON text, so callers cannot change what is stored by accident. */
export class MemoryArchiveStore implements ArchiveStore {
  readonly #files = new Map<string, string>();
  #puts = 0;

  put(matchId: string, archive: ReplayArchive): Promise<void> {
    return later(() => {
      this.#files.set(matchId, JSON.stringify(archive));
      this.#puts += 1;
    });
  }

  get(matchId: string): Promise<ReplayArchive | null> {
    return later(() => {
      const text = this.#files.get(matchId);
      return text === undefined ? null : (JSON.parse(text) as ReplayArchive);
    });
  }

  list(): Promise<string[]> {
    return later(() => [...this.#files.keys()].sort((a, b) => (a < b ? -1 : Number(a > b))));
  }

  remove(matchIds: readonly string[]): Promise<void> {
    return later(() => {
      for (const id of matchIds) this.#files.delete(id);
    });
  }

  /** Whether an archive is stored for the match. For tests. */
  has(matchId: string): boolean {
    return this.#files.has(matchId);
  }

  /** How many puts have been made, of any match. For tests. */
  get puts(): number {
    return this.#puts;
  }
}
