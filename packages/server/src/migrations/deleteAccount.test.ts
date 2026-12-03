// The delete-account migration (supabase/migrations/20261204000000_delete_account.sql) on the local Supabase stack:
// close_account changes nothing while a match is active, then erases everything keyed to the player, keeps finished
// matches without their id, and leaves a used gift code used. Every player here is made up for the run. Without a
// running local stack, one test says so and how to start it.
import { afterAll, expect, it } from "vitest";
import { rowsFor } from "../rows.ts";
import { onLocalStack, writeOf } from "../test/stack.ts";
import { answered, stackGame } from "../test/stackGame.ts";
import { client, freshId } from "./localStack.ts";

const NOW = 1_700_000_000_000;
const PERMISSION_DENIED = "42501";
const CHECK_VIOLATION = "23514";
const RATING = { rating: 1500, deviation: 200, volatility: 0.06, ranked_games: 1, updated_at: NOW };
const RECORD = { lio_wins: 1, lio_losses: 0, lio_draws: 0, sae_wins: 0, sae_losses: 0, sae_draws: 0 };

/** A hash no other run or test uses: 64 lowercase hex characters. */
const freshHash = (): string => `${freshId()}${freshId()}`.replaceAll("-", "");

await onLocalStack("delete-account migration on the local Supabase stack", (keys) => {
  const game = stackGame(keys);
  const players: string[] = [];
  const hashes: string[] = [];
  const receipts: string[] = [];
  const PLAYER_TABLES = [
    "seek",
    "rating",
    "rating_change",
    "entitlement",
    "gift_code_attempt",
    "checkout_attempt",
  ] as const;

  afterAll(async () => {
    const service = client(keys.url, keys.serviceKey);
    for (const table of PLAYER_TABLES) await service.from(table).delete().in("player", players);
    await service.from("match_invite").delete().in("host_id", players);
    await service.from("gift_code").delete().in("code_hash", hashes);
    await service.from("entitlement_chargeback").delete().in("receipt_ref", receipts);
  }, 60_000);

  const put = async (table: string, row: Record<string, unknown>): Promise<void> => {
    const { error } = await game.service.from(table).insert(row);
    if (error) throw new Error(`could not put in the ${table} test row: ${error.code}`);
  };
  const close = async (player: string): Promise<unknown> => {
    const { data, error } = await game.service.rpc("close_account", { p_player: player });
    if (error) throw new Error(`close_account failed: ${error.code}`);
    return data;
  };
  /**
   * One row for `player` in every table keyed to a player that needs no match (a joined invite and an alert do); the
   * used code's hash and the chargeback's receipt.
   */
  const fill = async (player: string): Promise<{ hash: string; receipt: string }> => {
    const [hash, receipt] = [freshHash(), `test-${freshId()}`];
    players.push(player);
    hashes.push(hash);
    receipts.push(receipt);
    await put("seek", { id: freshId(), player, rating: 1500, preset: "normal", platform: "web", created_at: NOW });
    await put("rating", { player, ...RATING, ...RECORD });
    await put("rating_change", {
      match_id: `test-${freshId()}`,
      player,
      rating_before: 1500,
      rating_after: 1510,
      ranked_games: 1,
      created_at: NOW,
    });
    await put("entitlement", { player, platform: "web", source: "test-store", created_at: NOW });
    await put("gift_code_attempt", { player, attempted_at: NOW });
    await put("checkout_attempt", { player, attempted_at: NOW });
    await put("match_invite", { code: `test-${freshId()}`, host_id: player, mode: "random", created_at: NOW });
    await put("gift_code", {
      code_hash: hash,
      platform: "steam",
      created_at: NOW,
      redeemed_by: player,
      redeemed_at: NOW,
    });
    await put("entitlement_chargeback", { source: "test-store", receipt_ref: receipt, player, platform: "web" });
    return { hash, receipt };
  };
  const rowsOf = async (player: string): Promise<Record<string, number>> => {
    const counts: Record<string, number> = {};
    for (const table of PLAYER_TABLES) {
      counts[table] = (await game.service.from(table).select("player").eq("player", player)).data!.length;
    }
    counts.match_invite = (await game.service.from("match_invite").select("code").eq("host_id", player)).data!.length;
    return counts;
  };
  const each = (count: number): Record<string, number> =>
    Object.fromEntries([...PLAYER_TABLES, "match_invite"].map((table) => [table, count]));

  /** A match between the two test users that `loser` resigned, stored as over. */
  const finished = async (loser: string): Promise<string> => {
    const start = await game.stored();
    const over = answered(start, loser, { resign: true });
    const { match } = rowsFor(writeOf(over));
    const { error } = await game.service.from("match").update(match).eq("match_id", match.match_id);
    if (error) throw new Error(`could not finish the test match: ${error.code}`);
    return match.match_id;
  };
  const playersOf = async (matchId: string) =>
    (await game.service.from("match").select("lio_player, sae_player").eq("match_id", matchId)).data![0];

  it("an active match always has both players: nulling one is refused", async () => {
    const start = await game.stored();
    const { error } = await game.service
      .from("match")
      .update({ lio_player: null })
      .eq("match_id", start.record.matchId);
    expect(error?.code).toBe(CHECK_VIOLATION);
    await game.service.from("match").delete().eq("match_id", start.record.matchId);
  });

  it("while the player has an active match, close_account answers null and changes nothing", async () => {
    const player = game.users[0]!.id;
    const start = await game.stored();
    await fill(player);
    expect(await close(player)).toBeNull();
    expect(await rowsOf(player)).toEqual(each(1));
    expect(await playersOf(start.record.matchId)).toEqual({ lio_player: player, sae_player: game.users[1]!.id });
    await game.service.from("match").delete().eq("match_id", start.record.matchId);
    await close(player);
  });

  it("erases everything keyed to the player and no one else's; finished matches stay without the id", async () => {
    const [player, opponent] = [game.users[0]!.id, game.users[1]!.id];
    const matchId = await finished(player);
    const mine = await fill(player);
    await fill(opponent);
    // An invite the player joined, and an alert queued for each of them. Both need a match of their own to point at.
    const joined = `test-${freshId()}`;
    const used = { host_id: opponent, joiner_id: player, match_id: matchId, mode: "random", created_at: NOW };
    await put("match_invite", { code: joined, ...used });
    for (const p of [player, opponent]) {
      await put("notify_queue", { match_id: matchId, player: p, seq: 0, waiting_seq: 0, queued_at: NOW });
    }

    expect(await close(player)).toEqual([matchId]);

    expect((await game.service.from("match_invite").select("code").eq("code", joined)).data).toEqual([]);
    const alerts = await game.service.from("notify_queue").select("player").eq("match_id", matchId);
    expect(alerts.data).toEqual([{ player: opponent }]);

    expect(await rowsOf(player)).toEqual(each(0));
    expect(await rowsOf(opponent)).toEqual(each(1));
    expect(await playersOf(matchId)).toEqual({ lio_player: null, sae_player: opponent });
    const held = await game.service.from("entitlement_chargeback").select("*").eq("receipt_ref", mine.receipt);
    expect(held.data).toEqual([expect.objectContaining({ player: null, platform: null })]);
    expect(await close(player), "a second run").toEqual([]);
  });

  it("a code the deleted player redeemed names nobody, and is still used for everyone else", async () => {
    const [player, stranger] = [freshId(), freshId()];
    players.push(stranger);
    const { hash } = await fill(player);
    expect(await close(player)).toEqual([]);
    const row = (await game.service.from("gift_code").select("*").eq("code_hash", hash)).data![0];
    expect(row).toMatchObject({ redeemed_by: null, redeemed_at: NOW });
    const again = await game.service.rpc("redeem_gift_code", { p_hash: hash, p_player: stranger, p_now: NOW + 1 });
    expect(again.data).toBe("used");
    const granted = await game.service.from("entitlement").select("id").eq("player", stranger);
    expect(granted.data).toEqual([]);
  });

  it.each(["signed-out client", "signed-in user"] as const)("a %s may not run close_account", async (who) => {
    const caller = who === "signed-out client" ? client(keys.url, keys.anonKey) : game.users[1]!.db;
    const { error } = await caller.rpc("close_account", { p_player: game.users[1]!.id });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});
