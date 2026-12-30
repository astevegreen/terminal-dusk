// The home menu's Replays list read on the local Supabase stack, under real row-level security: the query the app
// sends (packages/app/src/online/myReplays.ts, pinned there by myReplays.test.ts) gives a signed-in player only
// their own finished games that ended within the 5 days, newest first, and never the seed column; an owner of the Full
// Game asks without the 5 days, for the older ones too, of which the app keeps the last 5. A voided game comes
// back from the database too, and the app drops it (myReplays.test.ts). The server package cannot import the app, so
// the same filters are written out here, sent through the player's own signed-in client.
import { REPLAY_KEEP_MS, VOID_REASON } from "@terminal-dusk/host";
import { beforeAll, expect, it } from "vitest";
import { makeUser, onLocalStack, putIn, writeOf } from "./test/stack.ts";
import { stackGame } from "./test/stackGame.ts";

/** My games' columns (myGames.ts MY_GAMES_COLUMNS): never `seed`. */
const COLUMNS = "match_id,lio_player,sae_player,status,updated_at,ranked";
const HOUR = 60 * 60 * 1000;
const WON = { kind: "over", winner: "lio", reason: "victoryPoints" };

await onLocalStack("the Replays list read on the local Supabase stack", (keys) => {
  const game = stackGame(keys);
  const now = Date.now();
  const ids: Record<string, string> = {};

  /** Puts in a game between `lio` and `sae`, then sets its status and end time with the service role. */
  async function finished(name: string, lio: string, sae: string, status: unknown, updatedAt: number) {
    const start = game.fresh();
    const write = writeOf(start);
    const record = { ...write.record, players: { lio, sae } };
    await putIn(game.service, { ...write, record });
    const { error } = await game.service
      .from("match")
      .update({ status, updated_at: updatedAt, lio_player: lio, sae_player: sae })
      .eq("match_id", start.record.matchId);
    if (error) throw new Error(`could not set the ${name} test match: ${error.code}`);
    ids[name] = start.record.matchId;
  }

  beforeAll(async () => {
    const [me, rival] = game.users;
    const stranger = await makeUser(keys, game.service, "stranger");
    game.users.push(stranger);
    await finished("recent", me!.id, rival!.id, WON, now - HOUR);
    await finished("lastDay", rival!.id, me!.id, WON, now - REPLAY_KEEP_MS + HOUR);
    await finished("expired", me!.id, rival!.id, WON, now - REPLAY_KEEP_MS - HOUR);
    await finished("active", me!.id, rival!.id, { kind: "active" }, now - 2 * HOUR);
    await finished("voided", me!.id, rival!.id, { kind: "over", winner: null, reason: VOID_REASON }, now - 3 * HOUR);
    await finished("notMine", rival!.id, stranger.id, WON, now - HOUR);
  }, 60_000);

  it("gives the player's finished games ended within the 5 days, newest first, with only My games' columns", async () => {
    const me = game.users[0]!;
    // The app's filters, one for one, through the player's own signed-in client (PostgREST builds the same query).
    const { data, error } = await me.db
      .from("match")
      .select(COLUMNS)
      .or(`lio_player.eq.${me.id},sae_player.eq.${me.id}`)
      .eq("status->>kind", "over")
      .gte("updated_at", now - REPLAY_KEEP_MS)
      .order("updated_at", { ascending: false });
    expect(error).toBeNull();
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    // Only this run's matches: other stack tests may leave finished games of their own users, never of these.
    const mine = rows.filter((row) => Object.values(ids).includes(row.match_id as string));
    expect(mine.map((row) => row.match_id)).toEqual([ids.recent, ids.voided, ids.lastDay]);
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(COLUMNS.split(",").sort());
    expect(rows.find((row) => row.match_id === ids.recent)).toMatchObject({ status: WON, updated_at: now - HOUR });
  });

  it("without the 5 days, as an owner asks, gives the older finished games too, still only the player's own", async () => {
    const me = game.users[0]!;
    const { data, error } = await me.db
      .from("match")
      .select(COLUMNS)
      .or(`lio_player.eq.${me.id},sae_player.eq.${me.id}`)
      .eq("status->>kind", "over")
      .order("updated_at", { ascending: false });
    expect(error).toBeNull();
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    const mine = rows.filter((row) => Object.values(ids).includes(row.match_id as string));
    expect(mine.map((row) => row.match_id)).toEqual([ids.recent, ids.voided, ids.lastDay, ids.expired]);
  });
});
