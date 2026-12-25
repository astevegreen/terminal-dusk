// SupabaseStore.active against a stand-in client (#1106): it reads only the match id and ruleset of active matches, never
// the secret or seed, and its errors name only the step and the code. The real table is checked by the ActiveMatchStore
// contract on the local stack (stores.contract.stack.test.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { SupabaseStore } from "./supabaseStore.ts";

type Answer = { data: unknown; error: { code: string; message: string } | null };

/** A stand-in client that gives `answer` (or rejects), recording each step of the query. */
function fakeClient(answer: Answer | "throws") {
  const steps: unknown[][] = [];
  const reply = () => (answer === "throws" ? Promise.reject(new Error("fetch failed")) : Promise.resolve(answer));
  const step =
    (name: string) =>
    (...args: unknown[]) => {
      steps.push([name, ...args]);
      return name === "limit" ? reply() : query;
    };
  const query: Record<string, (...args: unknown[]) => unknown> = Object.fromEntries(
    ["select", "eq", "gt", "order", "limit"].map((name) => [name, step(name)]),
  );
  return { db: { from: step("from") } as unknown as SupabaseClient, steps };
}

describe("SupabaseStore.active", () => {
  it("reads only match_id and ruleset of active matches, by id, from after the one named", async () => {
    const fake = fakeClient({ data: [{ match_id: "m-2", ruleset: "rules-a" }], error: null });
    const store = new SupabaseStore(fake.db);
    expect(await store.active("m-1", 7)).toEqual([{ matchId: "m-2", ruleset: "rules-a" }]);
    const listed = [
      ["from", "match"],
      ["select", "match_id, ruleset"],
      ["eq", "status->>kind", "active"],
    ];
    const paged = [
      ["order", "match_id", { ascending: true }],
      ["limit", 7],
    ];
    expect(fake.steps).toEqual([...listed, ["gt", "match_id", "m-1"], ...paged]);
    fake.steps.length = 0;
    await store.active(null, 7);
    expect(fake.steps).toEqual([...listed, ...paged]);
  });

  it("an error names only the step and the database's code; a client that rejects gives no text of its own", async () => {
    const quoting = { data: null, error: { code: "57014", message: "quoted row" } };
    await expect(new SupabaseStore(fakeClient(quoting).db).active(null, 5)).rejects.toThrow(
      "Storage active failed: database error 57014.",
    );
    await expect(new SupabaseStore(fakeClient("throws").db).active(null, 5)).rejects.toThrow(
      "Storage active failed: the database did not answer.",
    );
  });
});
