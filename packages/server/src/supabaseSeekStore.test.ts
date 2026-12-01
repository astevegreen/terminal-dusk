// SupabaseSeekStore.open pages its read (#800): Supabase answers at most 1,000 rows a request, so a longer seek table
// is read a page at a time until a page comes back short. A fake client stands in for the database here; the stack
// test (supabaseSeekStore.stack.test.ts) reads 1,001 real rows.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { SEEK_PAGE, SupabaseSeekStore } from "./supabaseSeekStore.ts";
import type { SeekRow } from "./supabaseSeekStore.ts";

const row = (n: number): SeekRow => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  player: `player-${n}`,
  rating: 1500,
  preset: "normal",
  side: null,
  created_at: n,
  platform: "web",
});

type Answer = { data: unknown; error: { code: string } | null };

/** A client whose seek table holds `rows`, answering each ranged read with that slice; it records every range asked. */
function fakeDb(rows: SeekRow[], fail?: (from: number) => Answer | null) {
  const ranges: [number, number][] = [];
  const query = {
    select: () => query,
    order: () => query,
    range: (from: number, to: number) => {
      ranges.push([from, to]);
      return Promise.resolve(fail?.(from) ?? { data: rows.slice(from, to + 1), error: null });
    },
  };
  const db = { from: (table: string) => (table === "seek" ? query : null) } as unknown as SupabaseClient;
  return { db, ranges };
}

describe("SupabaseSeekStore.open pages past Supabase's 1,000-row answer", () => {
  it("asks for 1,000 rows a page", () => {
    expect(SEEK_PAGE).toBe(1000);
  });

  it("reads a table of 2,001 tickets whole, in order, in three pages", async () => {
    const rows = Array.from({ length: 2 * SEEK_PAGE + 1 }, (_, n) => row(n));
    const { db, ranges } = fakeDb(rows);
    const open = await new SupabaseSeekStore(db).open();
    expect(open.map((t) => t.id)).toEqual(rows.map((r) => r.id));
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("asks once more after a full last page, and stops on the empty one", async () => {
    const rows = Array.from({ length: SEEK_PAGE }, (_, n) => row(n));
    const { db, ranges } = fakeDb(rows);
    expect(await new SupabaseSeekStore(db).open()).toHaveLength(SEEK_PAGE);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("asks once for a short table, and an empty table gives no tickets", async () => {
    const short = fakeDb([row(1), row(2)]);
    expect(await new SupabaseSeekStore(short.db).open()).toHaveLength(2);
    expect(short.ranges).toEqual([[0, 999]]);
    expect(await new SupabaseSeekStore(fakeDb([]).db).open()).toEqual([]);
  });

  it("an error on a later page fails the whole read, naming only the code", async () => {
    const rows = Array.from({ length: SEEK_PAGE + 5 }, (_, n) => row(n));
    const { db } = fakeDb(rows, (from) => (from > 0 ? { data: null, error: { code: "57014" } } : null));
    await expect(new SupabaseSeekStore(db).open()).rejects.toThrow("Seek open failed: database error 57014.");
  });
});
