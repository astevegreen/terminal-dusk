// The online limit migration (supabase/migrations/20261229000000_online_limit.sql): how many online games a player may
// have at once. The text checks always run; the rest run on the local Supabase stack, where `pnpm test:migrations`
// applies every migration to an empty database first. They prove what counts as a game, that racing calls through all
// three functions never take more places than there are, that a caller from before the migration still works, and that no
// client may run the functions. The invite store contract (test/contracts/inviteStore.ts) covers the invites' own races.
// Without a running local stack, one test says so and how to start it.
import { afterAll, describe, expect, it } from "vitest";
import CLOCK_MIGRATION from "../../supabase/migrations/20261028000000_accept_invite_clock.sql?raw";
import MIGRATION from "../../supabase/migrations/20261229000000_online_limit.sql?raw";
import { INVITE_LIFE_MS } from "../inviteStore.ts";
import type { Invite } from "../inviteStore.ts";
import { rowsFor } from "../rows.ts";
import { SupabaseInviteStore } from "../supabaseInviteStore.ts";
import { SupabaseSeekStore } from "../supabaseSeekStore.ts";
import { expectedStart, inviteStack } from "../test/inviteStack.ts";
import { onLocalStack, putIn, writeOf } from "../test/stack.ts";
import { client, freshId } from "./localStack.ts";

const NOW = 1_700_000_000_000;
const PERMISSION_DENIED = "42501";
const SIGNATURES = [
  "public.online_game_count(uuid, bigint)",
  "public.create_invite(text, uuid, text, text, text, integer, bigint, integer)",
  "public.accept_invite(text, uuid, jsonb, jsonb, jsonb, jsonb, integer, integer)",
  "public.create_seek(uuid, uuid, integer, text, text, bigint, integer, text, integer)",
];
const flat = (sql: string): string => sql.replace(/\s+/g, " ");

describe("the online limit migration's text", () => {
  it("only the service role may run its four functions, each with an empty search path", () => {
    for (const fn of SIGNATURES) {
      expect(MIGRATION).toContain(`revoke execute on function ${fn} from public, anon, authenticated;`);
      expect(MIGRATION).toContain(`grant execute on function ${fn} to service_role;`);
    }
    expect(MIGRATION.match(/^grant /gm)).toHaveLength(SIGNATURES.length);
    expect(MIGRATION.match(/security invoker\s+set search_path = ''/g)).toHaveLength(SIGNATURES.length);
  });

  it("accept_invite still writes the match, its secret, views, events and invite as before", () => {
    const writes = (sql: string) => {
      const text = flat(sql);
      const from = text.indexOf("insert into public.match (");
      return text.slice(from, text.indexOf("return 'accepted';", from));
    };
    expect(writes(CLOCK_MIGRATION)).toContain("insert into public.match_secret");
    expect(writes(MIGRATION.slice(MIGRATION.indexOf("create function public.accept_invite")))).toBe(
      writes(CLOCK_MIGRATION),
    );
  });

  it("counts an open invite for as long as the server does, 7 days", () => {
    expect(MIGRATION).toContain(`p_now - ${INVITE_LIFE_MS}`);
  });
});

await onLocalStack("online limit migration on the local Supabase stack", (keys) => {
  const stack = inviteStack(keys);
  const players: string[] = [];
  afterAll(async () => {
    if (players.length > 0) await stack.service.from("seek").delete().in("player", players);
  }, 60_000);

  const newPlayer = (): string => {
    const id = freshId();
    players.push(id);
    return id;
  };
  const invites = () => new SupabaseInviteStore(stack.service);
  const seeks = () => new SupabaseSeekStore(stack.service);
  const invite = (host: string, createdAt = NOW): Invite => ({
    code: stack.code(),
    host,
    sides: { mode: "random" },
    createdAt,
  });
  const search = (player: string, online: number) =>
    seeks().create(
      { id: freshId(), player, rating: 1500, preset: "normal", side: null, createdAt: NOW, platform: "web" },
      { ranked: 5, online },
    );
  const game = (lio: string, sae: string) => expectedStart(stack.matchId(), { lio, sae }, NOW);
  /** An invite of someone new, for `player` to join with `limit` places. */
  const joinable = async (player: string, limit: number) => {
    const host = newPlayer();
    const theirs = invite(host);
    expect(await invites().save(theirs, 20)).toBe("saved");
    const write = writeOf(game(host, player));
    return () => invites().accept(theirs.code, player, write, { joiner: limit, host: 20 });
  };
  const count = async (player: string, now = NOW): Promise<unknown> =>
    (await stack.service.rpc("online_game_count", { p_player: player, p_now: now })).data;

  it("counts matches not over on either side, open invites under 7 days old and searches, each as one", async () => {
    const player = newPlayer();
    expect(await count(player)).toBe(0);
    await putIn(stack.service, writeOf(game(player, newPlayer())));
    await putIn(stack.service, writeOf(game(newPlayer(), player)));
    expect(await count(player)).toBe(2);
    const over = game(player, newPlayer());
    await putIn(stack.service, writeOf(over));
    const ended = await stack.service
      .from("match")
      .update({ status: { kind: "over", winner: "lio", reason: "resign" } })
      .eq("match_id", over.record.matchId);
    expect(ended.error).toBeNull();
    expect(await count(player)).toBe(2);
    expect(await invites().save(invite(player), 20)).toBe("saved");
    expect(await search(player, 20)).toBe("saved");
    expect(await count(player)).toBe(4);
    expect(await count(player, NOW + INVITE_LIFE_MS - 1)).toBe(4);
    expect(await count(player, NOW + INVITE_LIFE_MS)).toBe(3);
  }, 60_000);

  it("create_seek answers onlineLimit at the limit, and the ranked limit first", async () => {
    const player = newPlayer();
    expect(await invites().save(invite(player), 1)).toBe("saved");
    expect(await search(player, 1)).toBe("onlineLimit");
    for (let n = 0; n < 5; n++) expect(await search(player, 20)).toBe("saved");
    expect(await search(player, 1)).toBe("limit");
  }, 60_000);

  it("one place left, and an invite, a join and a search at once: exactly one takes it", async () => {
    for (let round = 0; round < 5; round++) {
      const player = newPlayer();
      const join = await joinable(player, 1);
      const answers: string[] = await Promise.all([
        invites().save(invite(player), 1),
        join(),
        search(player, 1),
        invites().save(invite(player), 1),
      ]);
      expect(answers.filter((a) => a === "saved" || a === "accepted")).toHaveLength(1);
      expect(await count(player)).toBe(1);
    }
  }, 60_000);

  it("two joins at once by a player with one place left: exactly one is accepted", async () => {
    for (let round = 0; round < 5; round++) {
      const player = newPlayer();
      const joins = [await joinable(player, 1), await joinable(player, 1)];
      expect((await Promise.all(joins.map((join) => join()))).toSorted((a, b) => a.localeCompare(b))).toEqual([
        "accepted",
        "limit",
      ]);
    }
  }, 60_000);

  it("pairing a player at 20 leaves them at 20", async () => {
    const [player, rival] = [newPlayer(), newPlayer()];
    for (let n = 0; n < 19; n++) await putIn(stack.service, writeOf(game(player, newPlayer())));
    const ids = [freshId(), freshId()] as [string, string];
    const ticket = { rating: 1500, preset: "normal", side: null, createdAt: NOW, platform: "web" } as const;
    const limits = { ranked: 5, online: 20 };
    expect(await seeks().create({ ...ticket, id: ids[0], player }, limits)).toBe("saved");
    expect(await seeks().create({ ...ticket, id: ids[1], player: rival }, limits)).toBe("saved");
    expect(await search(player, 20)).toBe("onlineLimit");
    expect(await seeks().pair(ids, writeOf(game(player, rival)))).toBe("paired");
    expect(await count(player)).toBe(20);
  }, 120_000);

  it("a caller from before the migration, which sends no limits, still joins", async () => {
    const [host, joiner] = [newPlayer(), newPlayer()];
    const theirs = invite(host);
    expect(await invites().save(theirs, 20)).toBe("saved");
    const start = game(host, joiner);
    const rows = rowsFor(writeOf(start));
    const { data, error } = await stack.service.rpc("accept_invite", {
      p_code: theirs.code,
      p_joiner: joiner,
      p_match: rows.match,
      p_secret: start.secret,
      p_views: rows.views,
      p_events: rows.events,
    });
    expect(error).toBeNull();
    expect(data).toBe("accepted");
  }, 60_000);

  it("no client may count a player's games or make an invite", async () => {
    const player = newPlayer();
    const made = invite(player);
    const args = {
      p_code: made.code,
      p_host: player,
      p_mode: "random",
      p_host_side: null,
      p_deadline_rule: null,
      p_deadline_days: null,
      p_created_at: NOW,
      p_limit: 20,
    };
    for (const who of [client(keys.url, keys.anonKey), stack.host.db]) {
      expect((await who.rpc("online_game_count", { p_player: player, p_now: NOW })).error?.code).toBe(
        PERMISSION_DENIED,
      );
      expect((await who.rpc("create_invite", args)).error?.code).toBe(PERMISSION_DENIED);
    }
    expect(await invites().find(made.code)).toBeNull();
  }, 60_000);
});
