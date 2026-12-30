// The Supabase side of the storage port (docs/architecture.md, Decision 5). It runs only with a client made
// with the service role key: clients can neither read `match_secret` nor run `commit_match`.
// The secret is passed through unopened, and no error it throws carries a row, the secret, a seed or a key.
import type { SupabaseClient } from "@supabase/supabase-js";
import { OWNER_KEPT_REPLAYS } from "@terminal-dusk/host";
import type { MatchRecord, MatchSecret, PlayerId } from "@terminal-dusk/host";
import type { ActiveMatch, ActiveMatchStore } from "./activeMatchStore.ts";
import type { DeadlineStore } from "./deadlineStore.ts";
import { matchRowFor, recordFromRow } from "./matchRow.ts";
import type { ReplayEnd, ReplayEndStore } from "./replayEndStore.ts";
import type { MatchRow } from "./rows.ts";
import { rowsFor } from "./rows.ts";
import type { CommitResult, LoadedMatch, MatchStore, MatchWrite, SaveResult } from "./store.ts";
import type { RatingRow } from "./ratings.ts";

/** The `match` columns, then the match's `match_secret` row embedded in the same query. */
const LOAD_COLUMNS =
  "match_id, lio_player, sae_player, ruleset, seed_hash, seed, seq, status, created_at, updated_at, clock, " +
  "next_deadline, ranked, match_secret(secret)";

/** The `rating` columns (ratings.ts, `RatingRow`). */
const RATING_COLUMNS =
  "player, rating, deviation, volatility, ranked_games, lio_wins, lio_losses, lio_draws, sae_wins, sae_losses, " +
  "sae_draws, updated_at";

/** How many match ids one `ended` query asks for (#862). */
export const ENDED_BATCH = 100;

type SecretRow = { secret: MatchSecret };
type LoadedRow = MatchRow & { match_secret: SecretRow | SecretRow[] | null };

/**
 * A storage failure. Its message names only the step, the match id and the database's error code, so it
 * can be logged: never the database's own message or details, which may quote a row.
 */
export class StorageError extends Error {
  /** `matchId` is null for a step about no one match (`due`, `ratings`, `ended`, `kept`, `active`). */
  constructor(
    step: "load" | "commit" | "ratings" | "due" | "saveClock" | "ended" | "kept" | "active",
    matchId: string | null,
    reason: string,
  ) {
    super(`Storage ${step} failed${matchId === null ? "" : ` for match ${matchId}`}: ${reason}.`);
    this.name = "StorageError";
  }
}

const reasonOf = (error: { code?: string } | null | undefined): string =>
  error?.code ? `database error ${error.code}` : "the database did not answer";

/**
 * A `MatchStore` over the `match`, `match_secret`, `match_view` and `match_event` tables, and the deadline
 * sweep's `DeadlineStore` over the `match` table's `clock` and `next_deadline` columns.
 */
export class SupabaseStore implements MatchStore, DeadlineStore, ReplayEndStore, ActiveMatchStore {
  readonly #db: SupabaseClient;

  /** `db` must be made with the service role key. */
  constructor(db: SupabaseClient) {
    this.#db = db;
  }

  /** One query reads the match row and its secret together, so both always come from the same commit. */
  async load(matchId: string): Promise<LoadedMatch | null> {
    let answer;
    try {
      answer = await this.#db.from("match").select(LOAD_COLUMNS).eq("match_id", matchId).maybeSingle();
    } catch {
      throw new StorageError("load", matchId, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("load", matchId, reasonOf(error));
    if (data === null) return null;
    const { match_secret: embedded, ...row } = data as unknown as LoadedRow;
    const secretRow = Array.isArray(embedded) ? embedded[0] : embedded;
    if (!secretRow) throw new StorageError("load", matchId, "the match has no secret row");
    return { record: recordFromRow(row), secret: secretRow.secret };
  }

  /** Builds the commit's rows (rows.ts) and saves them all in one call to the `commit_match` SQL function. */
  async commit(matchId: string, expectedSeq: number, write: MatchWrite): Promise<CommitResult> {
    const rows = rowsFor(write);
    let answer;
    try {
      answer = await this.#db.rpc("commit_match", {
        p_match_id: matchId,
        p_expected_seq: expectedSeq,
        p_match: rows.match,
        p_secret: write.secret,
        p_views: rows.views,
        p_events: rows.events,
        p_ratings: write.ratings ?? null,
      });
    } catch {
      throw new StorageError("commit", matchId, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("commit", matchId, reasonOf(error));
    if (data === "saved" || data === "conflict" || data === "ratingsMoved") return data;
    throw new StorageError("commit", matchId, "the database gave an unexpected answer");
  }

  /** The `rating` rows of these players; an unrated player has none. */
  async ratings(players: readonly PlayerId[]): Promise<RatingRow[]> {
    let answer;
    try {
      answer = await this.#db
        .from("rating")
        .select(RATING_COLUMNS)
        .in("player", [...players]);
    } catch {
      throw new StorageError("ratings", null, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("ratings", null, reasonOf(error));
    return data as unknown as RatingRow[];
  }

  /** Active matches whose `next_deadline` is at or before `now`, by that deadline, then by match id. */
  async due(now: number): Promise<string[]> {
    let answer;
    try {
      answer = await this.#db
        .from("match")
        .select("match_id")
        .lte("next_deadline", now)
        .eq("status->>kind", "active")
        .order("next_deadline", { ascending: true })
        .order("match_id", { ascending: true });
    } catch {
      throw new StorageError("due", null, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("due", null, reasonOf(error));
    return (data as { match_id: string }[]).map((row) => row.match_id);
  }

  /**
   * When each named match ended (#862): only `match_id`, `status` and `updated_at` from the `match` rows, never the
   * secret or seed, at most ENDED_BATCH ids per query (they go in the request's address).
   */
  async ended(matchIds: readonly string[]): Promise<ReplayEnd[]> {
    const ends: ReplayEnd[] = [];
    for (let start = 0; start < matchIds.length; start += ENDED_BATCH) {
      const batch = matchIds.slice(start, start + ENDED_BATCH);
      let answer;
      try {
        answer = await this.#db.from("match").select("match_id, status, updated_at").in("match_id", batch); // NOSONAR: await in a loop, one batch at a time
      } catch {
        throw new StorageError("ended", null, "the database did not answer");
      }
      const { data, error } = answer;
      if (error) throw new StorageError("ended", null, reasonOf(error));
      for (const row of data as unknown as Pick<MatchRow, "match_id" | "status" | "updated_at">[]) {
        ends.push({ matchId: row.match_id, over: row.status.kind === "over", updatedAt: row.updated_at });
      }
    }
    return ends;
  }

  /** The finished matches an owner keeps past the 5 days, from the `kept_replays` function: match ids alone. */
  async keptForOwners(matchIds: readonly string[]): Promise<string[]> {
    if (matchIds.length === 0) return [];
    let answer;
    try {
      answer = await this.#db.rpc("kept_replays", { p_match_ids: [...matchIds], p_keep: OWNER_KEPT_REPLAYS });
    } catch {
      throw new StorageError("kept", null, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("kept", null, reasonOf(error));
    if (!Array.isArray(data)) throw new StorageError("kept", null, "the database gave an unexpected answer");
    return data as string[];
  }

  /** Active matches after the id `after`, by match id: only `match_id` and `ruleset`, never the secret or seed. */
  async active(after: string | null, limit: number): Promise<ActiveMatch[]> {
    let answer;
    try {
      const query = this.#db.from("match").select("match_id, ruleset").eq("status->>kind", "active");
      answer = await (after === null ? query : query.gt("match_id", after))
        .order("match_id", { ascending: true })
        .limit(limit);
    } catch {
      throw new StorageError("active", null, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("active", null, reasonOf(error));
    return (data as Pick<MatchRow, "match_id" | "ruleset">[]).map((row) => ({
      matchId: row.match_id,
      ruleset: row.ruleset,
    }));
  }

  /**
   * One update of the match row's `clock`, `next_deadline` and `updated_at`, where the seq is still
   * `expectedSeq`. It writes no view or event row: an extension keeps its seq, so new event rows would clash.
   */
  async saveClock(matchId: string, expectedSeq: number, record: MatchRecord): Promise<SaveResult> {
    const row = matchRowFor(record);
    let answer;
    try {
      answer = await this.#db
        .from("match")
        .update({ clock: row.clock, next_deadline: row.next_deadline, updated_at: row.updated_at })
        .eq("match_id", matchId)
        .eq("seq", expectedSeq)
        .select("match_id");
    } catch {
      throw new StorageError("saveClock", matchId, "the database did not answer");
    }
    const { data, error } = answer;
    if (error) throw new StorageError("saveClock", matchId, reasonOf(error));
    return Array.isArray(data) && data.length > 0 ? "saved" : "conflict";
  }
}
