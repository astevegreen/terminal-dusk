// SupabaseSeekStore against the real seek table and create_seek on the local Supabase stack (#800): create stores a
// ticket that open returns, cancel removes only the caller's own ticket, a second create of the same ticket is refused
// by the table's primary key, and open reads past Supabase's 1,000-row page. Each test's players are made up, so other
// files' tickets never get in the way; their tickets are removed afterwards. Without a running local stack, one test
// says so.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, expect, it } from "vitest";
import { RANKED_LIMIT } from "./matchmake.ts";
import { client, freshId } from "./migrations/localStack.ts";
import type { SeekTicket } from "./seekStore.ts";
import { SEEK_PAGE, SupabaseSeekStore } from "./supabaseSeekStore.ts";
import { onLocalStack } from "./test/stack.ts";

const NOW = 1_700_000_000_000;
const LIMITS = { ranked: RANKED_LIMIT, online: 20 };

await onLocalStack("SupabaseSeekStore on the local Supabase stack (#800)", (keys) => {
  let service: SupabaseClient;
  let store: SupabaseSeekStore;
  const players: string[] = [];

  beforeAll(() => {
    service = client(keys.url, keys.serviceKey);
    store = new SupabaseSeekStore(service);
  });

  afterEach(async () => {
    if (players.length > 0) await service.from("seek").delete().in("player", players);
    players.length = 0;
  }, 60_000);

  const ticket = (over: Partial<SeekTicket> = {}): SeekTicket => {
    const made: SeekTicket = {
      id: freshId(),
      player: freshId(),
      rating: 1500,
      preset: "normal",
      side: "lio",
      createdAt: NOW,
      platform: "web",
      ...over,
    };
    players.push(made.player);
    return made;
  };
  const stored = async (id: string) => (await service.from("seek").select("id").eq("id", id)).data?.length ?? 0;

  it("create stores a ticket that open returns, every field as it was given", async () => {
    const mine = ticket({ side: null, preset: "fast", rating: 1612, platform: "steam" });
    expect(await store.create(mine, LIMITS)).toBe("saved");
    const open = await store.open();
    expect(open.filter((t) => t.id === mine.id)).toEqual([mine]);
  }, 60_000);

  it("cancel removes the caller's own ticket and leaves another player's", async () => {
    const mine = ticket();
    const theirs = ticket();
    expect(await store.create(mine, LIMITS)).toBe("saved");
    expect(await store.create(theirs, LIMITS)).toBe("saved");
    expect(await store.cancel(theirs.id, mine.player)).toBe(false);
    expect(await stored(theirs.id)).toBe(1);
    expect(await store.cancel(mine.id, mine.player)).toBe(true);
    expect(await stored(mine.id)).toBe(0);
    expect(await stored(theirs.id)).toBe(1);
    expect(await store.cancel(mine.id, mine.player)).toBe(false);
  }, 60_000);

  it("a second create of the same ticket is refused by the primary key, and the first stays as it was", async () => {
    const first = ticket();
    expect(await store.create(first, LIMITS)).toBe("saved");
    const again = ticket({ id: first.id });
    await expect(store.create(again, LIMITS)).rejects.toThrow("Seek create failed: database error 23505.");
    const rows = await service.from("seek").select("player").eq("id", first.id);
    expect(rows.data).toEqual([{ player: first.player }]);
  }, 60_000);

  it("open reads a table of more than one page whole", async () => {
    // One made-up player holds them all (a direct insert skips create_seek's limit), so the clean-up is one filter.
    // Their times (0 to 1,000 ms after 1970) sort ahead of every other file's tickets (all at NOW or later), so the
    // stack test files running alongside, adding and removing their own tickets, can't shift one of ours across the
    // page edge between two reads.
    const player = ticket().player;
    const many = Array.from({ length: SEEK_PAGE + 1 }, (_, n) => ({ ...ticket(), player, createdAt: n }));
    players.length = 0;
    players.push(player);
    const rows = many.map((t) => ({
      id: t.id,
      player: t.player,
      rating: t.rating,
      preset: t.preset,
      side: t.side,
      created_at: t.createdAt,
      platform: t.platform,
    }));
    expect((await service.from("seek").insert(rows)).error).toBeNull();
    const wanted = new Set(many.map((t) => t.id));
    const open = await store.open();
    expect(open.length).toBeGreaterThan(SEEK_PAGE);
    // Every one of our 1,001 tickets comes back, oldest first: the read went past the first page.
    expect(open.filter((t) => wanted.has(t.id)).map((t) => t.id)).toEqual(many.map((t) => t.id));
  }, 120_000);
});
