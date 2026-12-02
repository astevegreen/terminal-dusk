// The replays bucket migration (supabase/migrations/20261202000000_replay_bucket.sql, #811, criterion 4). The text
// checks always run; the rest run on the local Supabase stack, where `pnpm test:migrations` applies every migration
// to an empty database first. No client, the match's own players included, may list, download, upload, update or
// delete an archive; only the service role may.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import BUCKET_MIGRATION from "../../supabase/migrations/20261202000000_replay_bucket.sql?raw";
import { archiveFileName } from "../archiveStore.ts";
import { REPLAY_BUCKET } from "../supabaseArchiveStore.ts";
import { makeUser, onLocalStack } from "../test/stack.ts";
import type { TestUser } from "../test/stack.ts";
import { client, freshId } from "./localStack.ts";

const BYTES = new Uint8Array([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

describe("the replay bucket migration's text", () => {
  it("makes the bucket replays, not public, even if it was there and public before", () => {
    expect(BUCKET_MIGRATION).toMatch(
      /insert into storage\.buckets \(id, name, public\)\s+values \('replays', 'replays', false\)/,
    );
    expect(BUCKET_MIGRATION).toMatch(/on conflict \(id\) do update set public = false;/);
  });

  it("adds no Storage policy and grants nothing to any client", () => {
    expect(BUCKET_MIGRATION).not.toMatch(/create policy/i);
    expect(BUCKET_MIGRATION).not.toMatch(/\bgrant\b/i);
    expect(BUCKET_MIGRATION).not.toMatch(/disable row level security/i);
  });
});

await onLocalStack("the replays bucket on the local Supabase stack", (keys) => {
  let service: SupabaseClient;
  const users: TestUser[] = [];
  const files: string[] = [];

  beforeAll(async () => {
    service = client(keys.url, keys.serviceKey);
    users.push(await makeUser(keys, service, "replay-player"), await makeUser(keys, service, "replay-stranger"));
  }, 60_000);

  afterAll(async () => {
    if (files.length > 0) await service.storage.from(REPLAY_BUCKET).remove(files);
    for (const user of users) await service.auth.admin.deleteUser(user.id);
  }, 60_000);

  /** A file the service role puts in, named for a match the player user plays. */
  async function storedFile(): Promise<string> {
    const name = archiveFileName(`bucket-${freshId()}`);
    files.push(name);
    const { error } = await service.storage
      .from(REPLAY_BUCKET)
      .upload(name, BYTES, { contentType: "application/gzip" });
    expect(error).toBeNull();
    return name;
  }

  /** The bytes the service role reads back for `name`, or null when it is gone. */
  async function serviceRead(name: string): Promise<Uint8Array | null> {
    const { data } = await service.storage.from(REPLAY_BUCKET).download(name);
    if (!data) return null;
    return new Uint8Array(await (data as unknown as { arrayBuffer(): Promise<ArrayBuffer> }).arrayBuffer());
  }

  it("the bucket exists and is not public", async () => {
    const { data, error } = await service.storage.getBucket(REPLAY_BUCKET);
    expect(error).toBeNull();
    expect(data?.public).toBe(false);
  }, 60_000);

  it("the service role can upload and download", async () => {
    const name = await storedFile();
    expect(await serviceRead(name)).toEqual(BYTES);
  }, 60_000);

  it("signed out, a stranger and a player are each refused list, download, upload, update and delete", async () => {
    const name = await storedFile();
    const clients: [string, SupabaseClient][] = [
      ["signed out", client(keys.url, keys.anonKey)],
      ["a player", users[0]!.db],
      ["a stranger", users[1]!.db],
    ];
    for (const [who, db] of clients) {
      const bucket = db.storage.from(REPLAY_BUCKET);
      const listed = await bucket.list();
      expect(listed.data ?? [], `${who} list`).toEqual([]);
      const downloaded = await bucket.download(name);
      expect(downloaded.data, `${who} download`).toBeNull();
      const extra = archiveFileName(`bucket-${freshId()}`);
      files.push(extra);
      expect((await bucket.upload(extra, BYTES)).error, `${who} upload`).not.toBeNull();
      expect(await serviceRead(extra), `${who} upload stored nothing`).toBeNull();
      await bucket.update(name, new Uint8Array([1, 2, 3]));
      await bucket.remove([name]);
      expect(await serviceRead(name), `${who} update and delete changed nothing`).toEqual(BYTES);
    }
  }, 120_000);
});
