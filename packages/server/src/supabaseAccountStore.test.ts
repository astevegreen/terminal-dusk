// SupabaseAccountStore's answers and errors, with a stand-in client: what it accepts from the database, and that no
// error it throws carries the player id. What the calls do to real rows is checked on the local stack
// (src/migrations/deleteAccount.test.ts, deleteAccountHandler.stack.test.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { AccountStorageError, SupabaseAccountStore } from "./supabaseAccountStore.ts";

const PLAYER = "11111111-2222-4333-8444-555555555555";
const storeOf = (db: unknown): SupabaseAccountStore => new SupabaseAccountStore(db as SupabaseClient);
const erasing = (answer: unknown) => storeOf({ rpc: () => Promise.resolve(answer) }).erase(PLAYER);
const removing = (run: () => Promise<unknown>) => storeOf({ auth: { admin: { deleteUser: run } } }).removeUser(PLAYER);

describe("erase", () => {
  it.each([[["m-1", "m-2"]], [[]], [null]])("gives back the database's answer: %j", async (data) => {
    expect(await erasing({ data, error: null })).toEqual(data);
  });

  it("refuses an answer that is no list of ids", async () => {
    await expect(erasing({ data: [7], error: null })).rejects.toThrow(AccountStorageError);
  });

  it("takes a match that began meanwhile (the check refused the update) as still active", async () => {
    expect(await erasing({ data: null, error: { code: "23514" } })).toBeNull();
  });

  it("names only the step and the code when the database refuses", async () => {
    const error = { code: "42501", message: `denied for ${PLAYER}` };
    await expect(erasing({ data: null, error })).rejects.toThrow("Account erase failed: database error 42501.");
  });
});

describe("removeUser", () => {
  it("takes a user already removed as done", async () => {
    await expect(removing(async () => ({ data: null, error: { status: 404 } }))).resolves.toBeUndefined();
  });

  it("throws, without the id, when the user was not removed or nothing answered", async () => {
    await expect(removing(async () => ({ data: null, error: { status: 500, message: PLAYER } }))).rejects.toThrow(
      "Account removeUser failed: the user was not removed.",
    );
    await expect(removing(() => Promise.reject(new Error(PLAYER)))).rejects.toThrow(
      "Account removeUser failed: the database did not answer.",
    );
  });
});

describe("activeMatches", () => {
  it("refuses an id that is not a UUID before any call, since the id goes into the filter's text", async () => {
    await expect(storeOf({}).activeMatches("x,status.eq.1")).rejects.toThrow("the player id is malformed");
  });
});
