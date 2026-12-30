// The replay clean-up on the local Supabase stack (#811 criterion 18, #862): with the real `replays` bucket and
// `match` table, a replay whose game ended 6 days ago is deleted and one that ended 4 days ago is kept, the match rows
// stay, and a second run deletes nothing more. An old one a Full Game owner keeps stays until the game is taken back. Without a running local stack, one test says so and how to start it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it } from "vitest";
import { archiveFileName } from "./archiveStore.ts";
import { expireReplays } from "./expireReplays.ts";
import { client, freshId } from "./migrations/localStack.ts";
import { REPLAY_BUCKET, SupabaseArchiveStore } from "./supabaseArchiveStore.ts";
import { SupabaseStore } from "./supabaseStore.ts";
import { stubArchive } from "./test/contracts/archiveStore.ts";
import { overAt } from "./test/contracts/replayEndStore.ts";
import { created } from "./test/match.ts";
import { freshMatchId, onLocalStack, putIn } from "./test/stack.ts";

const TIMEOUT = 60_000;
const DAY = 24 * 60 * 60 * 1000;

await onLocalStack("the replay clean-up on the local Supabase stack", (keys) => {
  let service: SupabaseClient;
  const matchIds: string[] = [];

  beforeAll(() => {
    service = client(keys.url, keys.serviceKey);
  });

  afterAll(async () => {
    if (matchIds.length === 0) return;
    await service.storage.from(REPLAY_BUCKET).remove(matchIds.map(archiveFileName));
    await service.from("match").delete().in("match_id", matchIds);
  }, TIMEOUT);

  /** A finished match row that ended at `endedAt`, between two fresh players, with its replay file stored. */
  async function finishedWithReplay(endedAt: number, lio = freshId()): Promise<string> {
    const matchId = freshMatchId();
    matchIds.push(matchId);
    await putIn(service, overAt(created(matchId, { lio, sae: freshId() }), endedAt));
    await new SupabaseArchiveStore(service).put(matchId, stubArchive(matchId));
    return matchId;
  }

  it(
    "a 6-day-old replay file is deleted and a 4-day-old one kept; the match rows stay; a second run deletes neither",
    async () => {
      const now = Date.now();
      const old = await finishedWithReplay(now - 6 * DAY);
      const young = await finishedWithReplay(now - 4 * DAY);
      const archives = new SupabaseArchiveStore(service);
      const ends = new SupabaseStore(service);

      const results = await expireReplays(archives, ends, now);
      expect(results).toContainEqual({ matchId: old, status: "deleted" });
      expect(results).toContainEqual({ matchId: young, status: "kept" });
      expect(await archives.get(old)).toBeNull();
      expect(await archives.get(young)).toEqual(stubArchive(young));
      const listed = await archives.list();
      expect(listed).not.toContain(old);
      expect(listed).toContain(young);

      const rows = await service.from("match").select("match_id").in("match_id", [old, young]).order("match_id");
      expect(rows.data?.map((r: { match_id: string }) => r.match_id)).toEqual([old, young].sort());

      const again = await expireReplays(archives, ends, now);
      expect(again.find((r) => r.matchId === old)).toBeUndefined();
      expect(again).toContainEqual({ matchId: young, status: "kept" });
      expect(await archives.get(young)).toEqual(stubArchive(young));
    },
    TIMEOUT,
  );

  it(
    "an old replay file of a player who owns the Full Game is kept, and deleted once they no longer do",
    async () => {
      const now = Date.now();
      const owner = freshId();
      const old = await finishedWithReplay(now - 60 * DAY, owner);
      const archives = new SupabaseArchiveStore(service);
      const ends = new SupabaseStore(service);
      const given = await service
        .from("entitlement")
        .insert({ player: owner, platform: "steam", source: "test", created_at: 0 });
      expect(given.error).toBeNull();
      try {
        expect(await expireReplays(archives, ends, now)).toContainEqual({ matchId: old, status: "kept" });
        expect(await archives.get(old)).toEqual(stubArchive(old));
      } finally {
        await service.from("entitlement").delete().eq("player", owner);
      }
      expect(await expireReplays(archives, ends, now)).toContainEqual({ matchId: old, status: "deleted" });
      expect(await archives.get(old)).toBeNull();
    },
    TIMEOUT,
  );
});
