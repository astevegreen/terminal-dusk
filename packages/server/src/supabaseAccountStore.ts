// The Supabase side of the account deletion port (#744). It runs only with a client made with the service role key: no
// client role may run `close_account` (supabase/migrations/20261204000000_delete_account.sql) or remove a user.
// No error it throws carries a player id, a row or a key, so it can be logged.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlayerId } from "@terminal-dusk/host";
import type { AccountStore } from "./accountStore.ts";

type Step = "withdraw" | "activeMatches" | "erase" | "removeUser";
type Answer = { data: unknown; error: { code?: string | undefined; status?: number | undefined } | null };

/** An account storage failure: only the step and the database's error code, never its message or details. */
export class AccountStorageError extends Error {
  constructor(step: Step, reason: string) {
    super(`Account ${step} failed: ${reason}.`);
    this.name = "AccountStorageError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_FOUND = 404;
const CHECK_VIOLATION = "23514";

/** Runs one call; a throw or a rejection becomes an `AccountStorageError`. */
async function answerOf(step: Step, run: () => PromiseLike<unknown>): Promise<Answer> {
  try {
    return (await run()) as Answer;
  } catch {
    throw new AccountStorageError(step, "the database did not answer");
  }
}

/** The call's data; an error answer throws. */
async function dataOf(step: Step, run: () => PromiseLike<unknown>): Promise<unknown> {
  const { data, error } = await answerOf(step, run);
  if (error) throw new AccountStorageError(step, error.code ? `database error ${error.code}` : "no error code");
  return data;
}

const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === "string");

/** An `AccountStore` over the tables keyed to a player and Supabase Auth's admin API. */
export class SupabaseAccountStore implements AccountStore {
  readonly #db: SupabaseClient;

  /** `db` must be made with the service role key. */
  constructor(db: SupabaseClient) {
    this.#db = db;
  }

  async withdraw(player: PlayerId): Promise<void> {
    await dataOf("withdraw", () => this.#db.from("seek").delete().eq("player", player));
    await dataOf("withdraw", () => this.#db.from("match_invite").delete().eq("host_id", player).is("joiner_id", null));
  }

  async activeMatches(player: PlayerId): Promise<string[]> {
    // The id goes into the filter's text, so anything but a UUID is refused.
    if (!UUID.test(player)) throw new AccountStorageError("activeMatches", "the player id is malformed");
    const data = await dataOf("activeMatches", () =>
      this.#db
        .from("match")
        .select("match_id")
        .or(`lio_player.eq.${player},sae_player.eq.${player}`)
        .neq("status->>kind", "over")
        .order("match_id", { ascending: true }),
    );
    return (data as { match_id: string }[]).map((row) => row.match_id);
  }

  async erase(player: PlayerId): Promise<string[] | null> {
    const answer = await answerOf("erase", () => this.#db.rpc("close_account", { p_player: player }));
    // A match that began between close_account's check and its update trips match_players_until_over, and the whole
    // call rolls back: the same as finding it active.
    if (answer.error?.code === CHECK_VIOLATION) return null;
    const data = await dataOf("erase", () => Promise.resolve(answer));
    if (data === null || isTextList(data)) return data;
    throw new AccountStorageError("erase", "the database gave an unexpected answer");
  }

  async removeUser(player: PlayerId): Promise<void> {
    const { error } = await answerOf("removeUser", () => this.#db.auth.admin.deleteUser(player));
    if (error && error.status !== NOT_FOUND) throw new AccountStorageError("removeUser", "the user was not removed");
  }
}
