// SupabaseStore.ended against a stand-in client (#862): it reads only the match id, status and end time, never the
// secret or seed, asks for at most ENDED_BATCH ids at a time, and its errors name only the step and the code. The
// real table is checked by the ReplayEndStore contract on the local stack (stores.contract.stack.test.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { ENDED_BATCH, SupabaseStore } from "./supabaseStore.ts";

type Row = { match_id: string; status: unknown; updated_at: number };

/** A stand-in client over `rows` of the `match` table, recording each query's table, columns and ids. */
function fakeClient(rows: Row[], fail?: { code: string } | "throws") {
  const queries: { table: string; columns: string; ids: string[] }[] = [];
  const db = {
    from: (table: string) => ({
      select: (columns: string) => ({
        in: (column: string, ids: string[]) => {
          if (fail === "throws") return Promise.reject(new Error("fetch failed"));
          queries.push({ table, columns, ids: [...ids] });
          if (fail) return Promise.resolve({ data: null, error: { code: fail.code, message: "quoted row" } });
          const data = column === "match_id" ? rows.filter((r) => ids.includes(r.match_id)) : [];
          return Promise.resolve({ data, error: null });
        },
      }),
    }),
  };
  return { db: db as unknown as SupabaseClient, queries };
}

const over = { kind: "over", winner: "lio", reason: "resign" };

describe("SupabaseStore.ended", () => {
  it("reads only match_id, status and updated_at from the match table, and says which games are over", async () => {
    const fake = fakeClient([
      { match_id: "a", status: over, updated_at: 5 },
      { match_id: "b", status: { kind: "active" }, updated_at: 7 },
    ]);
    const ended = await new SupabaseStore(fake.db).ended(["a", "b", "c"]);
    expect(ended).toEqual([
      { matchId: "a", over: true, updatedAt: 5 },
      { matchId: "b", over: false, updatedAt: 7 },
    ]);
    expect(fake.queries).toEqual([{ table: "match", columns: "match_id, status, updated_at", ids: ["a", "b", "c"] }]);
  });

  it("asks in groups of at most ENDED_BATCH ids, and asks nothing for no ids", async () => {
    const ids = Array.from({ length: ENDED_BATCH * 2 + 1 }, (_, i) => `m-${i}`);
    const fake = fakeClient([]);
    await new SupabaseStore(fake.db).ended(ids);
    expect(fake.queries.map((q) => q.ids.length)).toEqual([ENDED_BATCH, ENDED_BATCH, 1]);
    const none = fakeClient([]);
    expect(await new SupabaseStore(none.db).ended([])).toEqual([]);
    expect(none.queries).toEqual([]);
  });

  it("an error names only the step and the database's code; a client that rejects gives no text of its own", async () => {
    await expect(new SupabaseStore(fakeClient([], { code: "57014" }).db).ended(["a"])).rejects.toThrow(
      "Storage ended failed: database error 57014.",
    );
    await expect(new SupabaseStore(fakeClient([], "throws").db).ended(["a"])).rejects.toThrow(
      "Storage ended failed: the database did not answer.",
    );
  });
});

describe("SupabaseStore.keptForOwners", () => {
  /** A stand-in client whose `rpc` answers `answer`, recording each call. */
  function fakeRpc(answer: { data: unknown; error: { code: string; message: string } | null } | "throws") {
    const calls: { name: string; args: unknown }[] = [];
    const rpc = (name: string, args: unknown) => {
      calls.push({ name, args });
      return answer === "throws" ? Promise.reject(new Error("fetch failed")) : Promise.resolve(answer);
    };
    return { store: new SupabaseStore({ rpc } as unknown as SupabaseClient), calls };
  }

  it("asks kept_replays for the last 5, and asks nothing for no ids", async () => {
    const { store, calls } = fakeRpc({ data: ["b"], error: null });
    expect(await store.keptForOwners(["a", "b"])).toEqual(["b"]);
    expect(calls).toEqual([{ name: "kept_replays", args: { p_match_ids: ["a", "b"], p_keep: 5 } }]);
    expect(await store.keptForOwners([])).toEqual([]);
    expect(calls).toHaveLength(1);
  });

  it("an error names only the step and the code; an answer that is not a list is an error too, never 'none kept'", async () => {
    const failing = fakeRpc({ data: null, error: { code: "57014", message: "quoted row" } });
    await expect(failing.store.keptForOwners(["a"])).rejects.toThrow("Storage kept failed: database error 57014.");
    await expect(fakeRpc("throws").store.keptForOwners(["a"])).rejects.toThrow(
      "Storage kept failed: the database did not answer.",
    );
    await expect(fakeRpc({ data: null, error: null }).store.keptForOwners(["a"])).rejects.toThrow(
      "Storage kept failed: the database gave an unexpected answer.",
    );
  });
});
