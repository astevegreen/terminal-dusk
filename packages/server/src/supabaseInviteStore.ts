// The Supabase side of the invite port (docs/architecture.md, Decision 5). It runs only with a client made with
// the service role key: clients can neither read `match_invite` nor run
// `create_invite` and `accept_invite`.
// No error it throws carries the invite code, a row, the secret, a seed or a key, so it can be logged.
import type { SupabaseClient } from "@supabase/supabase-js";
import { deadlineOf, sideModeOf } from "./invite.ts";
import { INVITE_LIFE_MS } from "./inviteStore.ts";
import type {
  AcceptResult,
  CancelResult,
  Invite,
  InviteStore,
  OnlineLimits,
  SaveResult,
  SideMode,
  StoredInvite,
} from "./inviteStore.ts";
import { rowsFor } from "./rows.ts";
import type { MatchWrite } from "./store.ts";

/** One row of the `match_invite` table. `joiner_id` and `match_id` are null until someone joins. */
export type InviteRow = {
  code: string;
  host_id: string;
  mode: SideMode["mode"];
  host_side: string | null;
  /** The deadline the host chose (rule and days): both set or both null (an invite with no clock). */
  deadline_rule: string | null;
  deadline_days: number | null;
  created_at: number;
  joiner_id: string | null;
  match_id: string | null;
};

const COLUMNS = "code, host_id, mode, host_side, deadline_rule, deadline_days, created_at, joiner_id, match_id";
/** Postgres's "unique violation": the code is already taken. */
const UNIQUE_VIOLATION = "23505";
/** The state the migration 20261213000000_invite_limits.sql raises for a host's sixth open invite. */
const INVITE_LIMIT = "TD001";

type Step = "save" | "find" | "accept" | "list" | "cancel";

/**
 * An invite storage failure. Its message names only the step, the database's error code and, for `accept`,
 * the match id: never the code, the database's own message or details, which may quote a row.
 */
export class InviteStorageError extends Error {
  constructor(step: Step, reason: string, matchId?: string) {
    super(`Invite ${step} failed${matchId === undefined ? "" : ` for match ${matchId}`}: ${reason}.`);
    this.name = "InviteStorageError";
  }
}

const reasonOf = (error: { code?: string } | null | undefined): string =>
  error?.code ? `database error ${error.code}` : "the database did not answer";

/** The row for a new, unused invite. */
export function inviteRowFor(invite: Invite): InviteRow {
  return {
    code: invite.code,
    host_id: invite.host,
    mode: invite.sides.mode,
    host_side: invite.sides.mode === "host" ? invite.sides.hostSide : null,
    deadline_rule: invite.deadline?.rule ?? null,
    deadline_days: invite.deadline?.days ?? null,
    created_at: invite.createdAt,
    joiner_id: null,
    match_id: null,
  };
}

/** The invite a row stands for, or null when the row breaks the invite rules (the table's checks forbid that). */
export function inviteFromRow(row: InviteRow): StoredInvite | null {
  const sides = sideModeOf(row.host_side === null ? { mode: row.mode } : { mode: row.mode, hostSide: row.host_side });
  if (sides === null) return null;
  const noDeadline = row.deadline_rule === null && row.deadline_days === null;
  const deadline = noDeadline ? undefined : deadlineOf({ rule: row.deadline_rule, days: row.deadline_days });
  if (deadline === null) return null;
  const { joiner_id: joiner, match_id: matchId } = row;
  return {
    code: row.code,
    host: row.host_id,
    sides,
    createdAt: row.created_at,
    ...(deadline === undefined ? {} : { deadline }),
    accepted: joiner !== null && matchId !== null ? { joiner, matchId } : null,
  };
}

/** Runs one database call, turning a thrown network failure into an `InviteStorageError`. */
async function call<T>(step: Step, run: () => PromiseLike<T>, matchId?: string): Promise<T> {
  try {
    return await run();
  } catch {
    throw new InviteStorageError(step, "the database did not answer", matchId);
  }
}

/** The invite a row stands for; a row that breaks the invite rules throws. */
function wellFormed(step: Step, row: InviteRow): StoredInvite {
  const found = inviteFromRow(row);
  if (found === null) throw new InviteStorageError(step, "the invite row is malformed");
  return found;
}

/** An `InviteStore` over the `match_invite` table and the match tables. */
export class SupabaseInviteStore implements InviteStore {
  readonly #db: SupabaseClient;

  /** `db` must be made with the service role key. */
  constructor(db: SupabaseClient) {
    this.#db = db;
  }

  /**
   * Stores the invite unused through `create_invite`, which counts the host's online games in the same step. The code is
   * the primary key, so an existing code is a clash and changes nothing.
   */
  async save(invite: Invite, limit: number): Promise<SaveResult> {
    const row = inviteRowFor(invite);
    const { data, error } = await call("save", () =>
      this.#db.rpc("create_invite", {
        p_code: row.code,
        p_host: row.host_id,
        p_mode: row.mode,
        p_host_side: row.host_side,
        p_deadline_rule: row.deadline_rule,
        p_deadline_days: row.deadline_days,
        p_created_at: row.created_at,
        p_limit: limit,
      }),
    );
    if (error?.code === UNIQUE_VIOLATION) return "clash";
    if (error?.code === INVITE_LIMIT) return "full";
    if (error) throw new InviteStorageError("save", reasonOf(error));
    if (data === "saved" || data === "limit") return data;
    throw new InviteStorageError("save", "the database gave an unexpected answer");
  }

  async find(code: string): Promise<StoredInvite | null> {
    const { data, error } = await call("find", () =>
      this.#db.from("match_invite").select(COLUMNS).eq("code", code).maybeSingle(),
    );
    if (error) throw new InviteStorageError("find", reasonOf(error));
    if (data === null) return null;
    return wellFormed("find", data as unknown as InviteRow);
  }

  async openOf(host: string, now: number): Promise<StoredInvite[]> {
    const { data, error } = await call("list", () =>
      this.#db
        .from("match_invite")
        .select(COLUMNS)
        .eq("host_id", host)
        .is("joiner_id", null)
        .gt("created_at", now - INVITE_LIFE_MS)
        .order("created_at", { ascending: false }),
    );
    if (error) throw new InviteStorageError("list", reasonOf(error));
    return (data as unknown as InviteRow[]).map((row) => wellFormed("list", row));
  }

  /**
   * One conditional delete. A join (`accept_invite`) holds the row's lock until it commits: this delete then finds the
   * invite joined and removes nothing. The other way round, the join finds no row. Only when nothing was removed is the
   * invite read, to tell the host that their own invite was joined.
   */
  async cancel(code: string, host: string, now: number): Promise<CancelResult> {
    const { data, error } = await call("cancel", () =>
      this.#db
        .from("match_invite")
        .delete()
        .eq("code", code)
        .eq("host_id", host)
        .is("joiner_id", null)
        .gt("created_at", now - INVITE_LIFE_MS)
        .select("code"),
    );
    if (error) throw new InviteStorageError("cancel", reasonOf(error));
    if ((data as unknown[]).length > 0) return "cancelled";
    const found = await this.find(code);
    return found?.host === host && found.accepted !== null ? "started" : "unavailable";
  }

  /** Builds the match's rows (rows.ts) and saves them with the invite's use in one call to `accept_invite`. */
  async accept(code: string, joiner: string, write: MatchWrite, limits: OnlineLimits): Promise<AcceptResult> {
    const rows = rowsFor(write);
    const matchId = write.record.matchId;
    const { data, error } = await call(
      "accept",
      () =>
        this.#db.rpc("accept_invite", {
          p_code: code,
          p_joiner: joiner,
          p_match: rows.match,
          p_secret: write.secret,
          p_views: rows.views,
          p_events: rows.events,
          p_joiner_limit: limits.joiner,
          p_host_limit: limits.host,
        }),
      matchId,
    );
    if (error) throw new InviteStorageError("accept", reasonOf(error), matchId);
    if (data === "accepted" || data === "unavailable" || data === "limit") return data;
    throw new InviteStorageError("accept", "the database gave an unexpected answer", matchId);
  }
}
