// SupabaseArchiveStore's list and remove over a fake Storage client (#862): every page of the bucket is listed, only
// `<matchId>.json.gz` names count, removes go out in groups of at most 1000, and errors name only the step and code.
// The real bucket is checked on the local stack (stores.contract.stack.test.ts, expireReplays.stack.test.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { LIST_PAGE, REMOVE_BATCH, REPLAY_BUCKET, SupabaseArchiveStore } from "./supabaseArchiveStore.ts";

type ListOptions = { limit: number; offset: number; sortBy?: unknown };

/**
 * A fake client whose bucket holds `names`, recording each list and remove call, or failing each with `fail`. It gives
 * at most `serverCap` names per list call, however many are asked for.
 */
function fakeClient(
  names: string[],
  fail?: { list?: unknown; remove?: unknown; throws?: boolean },
  serverCap = Infinity,
) {
  const files = new Set(names);
  const lists: { bucket: string; path: string; options: ListOptions }[] = [];
  const removes: { bucket: string; paths: string[] }[] = [];
  const bucket = (name: string) => ({
    list: (path: string, options: ListOptions) => {
      if (fail?.throws) return Promise.reject(new Error("network down"));
      lists.push({ bucket: name, path, options });
      if (fail?.list) return Promise.resolve({ data: null, error: fail.list });
      const page = [...files].sort().slice(options.offset, options.offset + Math.min(options.limit, serverCap));
      return Promise.resolve({ data: page.map((n) => ({ name: n, id: `id-${n}` })), error: null });
    },
    remove: (paths: string[]) => {
      if (fail?.throws) throw new Error("network down");
      removes.push({ bucket: name, paths: [...paths] });
      if (fail?.remove) return Promise.resolve({ data: null, error: fail.remove });
      for (const p of paths) files.delete(p);
      return Promise.resolve({ data: [], error: null });
    },
  });
  const db = { storage: { from: bucket } } as unknown as SupabaseClient;
  return { db, files, lists, removes };
}

describe("SupabaseArchiveStore.list", () => {
  it("lists every name when Storage gives fewer per call than asked for", async () => {
    const names = Array.from({ length: 250 }, (_, i) => `m-${String(i).padStart(5, "0")}.json.gz`);
    const fake = fakeClient(names, undefined, 100);
    const ids = await new SupabaseArchiveStore(fake.db).list();
    expect(ids).toEqual(names.map((name) => name.slice(0, -".json.gz".length)));
    expect(fake.lists.map((l) => l.options.offset)).toEqual([0, 100, 200, 250]);
  });

  it("lists the bucket's top level page by page, by name, until an empty page, and gives the match ids", async () => {
    const names = Array.from({ length: LIST_PAGE + 5 }, (_, i) => `m-${String(i).padStart(5, "0")}.json.gz`);
    const fake = fakeClient(names);
    const ids = await new SupabaseArchiveStore(fake.db).list();
    expect(ids).toHaveLength(LIST_PAGE + 5);
    expect(ids[0]).toBe("m-00000");
    expect(fake.lists.map((l) => l.options.offset)).toEqual([0, LIST_PAGE, LIST_PAGE + 5]);
    expect(fake.lists.every((l) => l.bucket === REPLAY_BUCKET && l.path === "" && l.options.limit === LIST_PAGE)).toBe(
      true,
    );
  });

  it("skips every name that is not <matchId>.json.gz", async () => {
    const fake = fakeClient(["a.json.gz", "b.json", "notes.txt", ".json.gz", "folder", "c.json.gz"]);
    expect(await new SupabaseArchiveStore(fake.db).list()).toEqual(["a", "c"]);
  });

  it("an error names only the step and Storage's code; a client that rejects gives no text of its own", async () => {
    const error = { status: 500, statusCode: "500", message: "boom secret" };
    await expect(new SupabaseArchiveStore(fakeClient([], { list: error }).db).list()).rejects.toThrow(
      "Replay list failed: Storage error 500.",
    );
    await expect(new SupabaseArchiveStore(fakeClient([], { throws: true }).db).list()).rejects.toThrow(
      "Replay list failed: Storage did not answer.",
    );
  });
});

describe("SupabaseArchiveStore.remove", () => {
  it("removes <matchId>.json.gz for each id, in groups of at most REMOVE_BATCH, from the replays bucket", async () => {
    const ids = Array.from({ length: REMOVE_BATCH + 1 }, (_, i) => `m-${i}`);
    const fake = fakeClient([...ids.map((id) => `${id}.json.gz`), "keep.json.gz"]);
    await new SupabaseArchiveStore(fake.db).remove(ids);
    expect(fake.removes.map((r) => r.paths.length)).toEqual([REMOVE_BATCH, 1]);
    expect(fake.removes.every((r) => r.bucket === REPLAY_BUCKET)).toBe(true);
    expect(fake.removes[0]!.paths[0]).toBe("m-0.json.gz");
    expect([...fake.files]).toEqual(["keep.json.gz"]);
  });

  it("no ids makes no call", async () => {
    const fake = fakeClient(["a.json.gz"]);
    await new SupabaseArchiveStore(fake.db).remove([]);
    expect(fake.removes).toEqual([]);
  });

  it("an error names only the step and Storage's code; a client that throws gives no text of its own", async () => {
    const error = { status: 500, statusCode: "500", message: "boom secret" };
    await expect(new SupabaseArchiveStore(fakeClient([], { remove: error }).db).remove(["x"])).rejects.toThrow(
      "Replay remove failed: Storage error 500.",
    );
    await expect(new SupabaseArchiveStore(fakeClient([], { throws: true }).db).remove(["x"])).rejects.toThrow(
      "Replay remove failed: Storage did not answer.",
    );
  });
});
