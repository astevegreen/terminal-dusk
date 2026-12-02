// SupabaseArchiveStore over a fake Storage client (#811): the file name, gzip, upsert, "not found" as null, and
// errors that name only the step, the match id and Storage's code. The real bucket is checked on the local stack
// (stores.contract.stack.test.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { hostArchive } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { gunzipJson, gzipJson } from "./gzipJson.ts";
import { isNotFound, REPLAY_BUCKET, SupabaseArchiveStore } from "./supabaseArchiveStore.ts";
import { ruleset, SEED } from "./test/match.ts";
import { finishedMatch } from "./test/replays.ts";

type Uploaded = { bucket: string; path: string; bytes: Uint8Array; options: unknown };

/** A fake client whose Storage keeps uploads in memory, or answers each call with `fail`. */
function fakeClient(fail?: { upload?: unknown; download?: unknown; throws?: boolean }) {
  const files = new Map<string, Uint8Array>();
  const uploads: Uploaded[] = [];
  const bucket = (name: string) => ({
    upload: (path: string, bytes: Uint8Array, options: unknown) => {
      if (fail?.throws) throw new Error(`network down ${SEED}`);
      uploads.push({ bucket: name, path, bytes, options });
      if (fail?.upload) return Promise.resolve({ data: null, error: fail.upload });
      files.set(path, bytes);
      return Promise.resolve({ data: { path }, error: null });
    },
    download: (path: string) => {
      if (fail?.throws) return Promise.reject(new Error(`network down ${SEED}`));
      if (fail?.download) return Promise.resolve({ data: null, error: fail.download });
      const bytes = files.get(path);
      if (!bytes)
        return Promise.resolve({ data: null, error: { status: 400, statusCode: "404", message: "Object not found" } });
      const copy = bytes.slice();
      return Promise.resolve({ data: { arrayBuffer: () => Promise.resolve(copy.buffer) }, error: null });
    },
  });
  const db = { storage: { from: bucket } } as unknown as SupabaseClient;
  return { db, files, uploads };
}

describe("SupabaseArchiveStore", () => {
  it("uploads <matchId>.json.gz to the replays bucket, gzipped, with upsert, and reads it back", async () => {
    const { record, secret } = await finishedMatch("resign");
    const built = hostArchive(ruleset, record, secret);
    if (!built.ok) throw new Error(built.error.code);
    const fake = fakeClient();
    const store = new SupabaseArchiveStore(fake.db);
    await store.put("m-1", built.value);
    expect(fake.uploads).toHaveLength(1);
    const [upload] = fake.uploads;
    expect(upload!.bucket).toBe(REPLAY_BUCKET);
    expect(upload!.path).toBe("m-1.json.gz");
    expect(upload!.options).toEqual({ upsert: true, contentType: "application/gzip" });
    expect([upload!.bytes[0], upload!.bytes[1]]).toEqual([0x1f, 0x8b]);
    expect(await gunzipJson(upload!.bytes)).toEqual(built.value);
    expect(await store.get("m-1")).toEqual(built.value);
  });

  it("a file that is not there gives null", async () => {
    expect(await new SupabaseArchiveStore(fakeClient().db).get("nothing")).toBeNull();
  });

  it("other Storage errors throw, naming the step, the match id and the code, never Storage's message", async () => {
    const error = { status: 500, statusCode: "500", message: `boom ${SEED}` };
    const store = new SupabaseArchiveStore(fakeClient({ upload: error, download: error }).db);
    const { secret } = await finishedMatch("resign");
    const archive = { matchId: "m-2", seed: secret.seed } as never;
    await expect(store.put("m-2", archive)).rejects.toThrow("Replay put failed for match m-2: Storage error 500.");
    await expect(store.get("m-2")).rejects.toThrow("Replay get failed for match m-2: Storage error 500.");
  });

  it("a client that throws or rejects gives an error with none of its text", async () => {
    const store = new SupabaseArchiveStore(fakeClient({ throws: true }).db);
    const put = store.put("m-3", { matchId: "m-3" } as never);
    await expect(put).rejects.toThrow("Replay put failed for match m-3: Storage did not answer.");
    await expect(store.get("m-3")).rejects.toThrow("Replay get failed for match m-3: Storage did not answer.");
  });

  it("a stored file that is not gzipped JSON throws without its contents", async () => {
    const fake = fakeClient();
    fake.files.set("m-4.json.gz", new Uint8Array([1, 2, 3]));
    await expect(new SupabaseArchiveStore(fake.db).get("m-4")).rejects.toThrow(
      "Replay get failed for match m-4: the stored file is not a gzipped archive.",
    );
  });

  it("isNotFound knows Storage's not-found answers and nothing else", () => {
    expect(isNotFound({ status: 400, statusCode: "404", message: "Object not found" })).toBe(true);
    expect(isNotFound({ status: 404 })).toBe(true);
    expect(isNotFound({ error: "not_found" })).toBe(true);
    expect(isNotFound({ originalError: { status: 404 } })).toBe(true);
    expect(isNotFound({ status: 500, statusCode: "500", message: "Internal" })).toBe(false);
    expect(isNotFound(null)).toBe(false);
    expect(isNotFound("not found")).toBe(false);
  });
});

describe("gzipJson", () => {
  it("round-trips a value through gzip, and refuses bytes that are not gzip", async () => {
    const value = { a: [1, 2, 3], b: "replay", c: { d: null } };
    const bytes = await gzipJson(value);
    expect([bytes[0], bytes[1]]).toEqual([0x1f, 0x8b]);
    expect(await gunzipJson(bytes)).toEqual(value);
    await expect(gunzipJson(new Uint8Array([0, 1, 2]))).rejects.toThrow();
  });
});
