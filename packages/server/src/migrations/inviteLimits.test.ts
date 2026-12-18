// The invite limits migration (supabase/migrations/20261213000000_invite_limits.sql; #1189) on the local Supabase
// stack: a host's sixth open invite is refused by the database itself, only open and unexpired invites count, two
// inserts at once cannot both take the last place, and a client cannot run the trigger's function.
// Without a running local stack, one test says so and how to start it.
import { describe, expect, it } from "vitest";
import MIGRATION from "../../supabase/migrations/20261213000000_invite_limits.sql?raw";
import { expectedStart, inviteStack } from "../test/inviteStack.ts";
import { onLocalStack, putIn, writeOf } from "../test/stack.ts";
import { client } from "./localStack.ts";

const NOW = 1_700_000_000_000;
const WEEK = 7 * 86_400_000;
const INVITE_LIMIT = "TD001";

describe("the invite limits migration's text", () => {
  it("withdraws every right to run the trigger's function from clients, and grants none", () => {
    expect(MIGRATION).toContain("revoke all on function public.match_invite_cap() from public, anon, authenticated;");
    expect(MIGRATION.split("\n").filter((line) => line.trim().toLowerCase().startsWith("grant "))).toEqual([]);
  });

  it("runs the cap before each insert, per row, with an empty search path", () => {
    expect(MIGRATION).toMatch(/create trigger match_invite_cap before insert on public\.match_invite\s+for each row/);
    expect(MIGRATION).toContain("security invoker\nset search_path = ''");
  });
});

type Row = Record<string, unknown>;

await onLocalStack("invite limits migration on the local Supabase stack", (keys) => {
  const stack = inviteStack(keys);
  const unused = (change: Row = {}): Row => ({
    code: stack.code(),
    host_id: stack.host.id,
    mode: "random",
    host_side: null,
    deadline_rule: null,
    deadline_days: null,
    created_at: NOW,
    joiner_id: null,
    match_id: null,
    ...change,
  });
  const insert = (row: Row) => stack.service.from("match_invite").insert(row);
  const fillFive = async (host: string, at = NOW): Promise<void> => {
    for (let i = 0; i < 5; i++) expect((await insert(unused({ host_id: host, created_at: at }))).error).toBeNull();
  };

  it("refuses a host's sixth open invite with its own error, and stores nothing", async () => {
    const host = stack.third.id;
    await fillFive(host);
    const sixth = unused({ host_id: host });
    expect((await insert(sixth)).error?.code).toBe(INVITE_LIMIT);
    const found = await stack.service
      .from("match_invite")
      .select("code")
      .eq("code", sixth.code as string);
    expect(found.data).toEqual([]);
    // Another host is not held by it.
    expect((await insert(unused())).error).toBeNull();
  });

  it("counts only open invites: a joined one frees a place", async () => {
    const host = stack.joiner.id;
    await fillFive(host);
    const matchId = stack.matchId();
    await putIn(stack.service, writeOf(expectedStart(matchId, { lio: host, sae: stack.host.id }, NOW)));
    const first = await stack.service.from("match_invite").select("code").eq("host_id", host).limit(1);
    const joined = await stack.service
      .from("match_invite")
      .update({ joiner_id: stack.host.id, match_id: matchId })
      .eq("code", first.data![0]!.code as string);
    expect(joined.error).toBeNull();
    expect((await insert(unused({ host_id: host }))).error).toBeNull();
  });

  it("counts only invites under 7 days old at the new invite's time", async () => {
    const host = stack.third.id;
    // The earlier test left this host with five at NOW; one made 7 days later finds them all expired.
    expect((await insert(unused({ host_id: host, created_at: NOW + WEEK }))).error).toBeNull();
    expect((await insert(unused({ host_id: host, created_at: NOW + WEEK - 1 }))).error?.code).toBe(INVITE_LIMIT);
  });

  it("lets only five of a host's inserts at once through", async () => {
    const host = stack.host.id;
    const at = NOW + 10 * WEEK;
    const results = await Promise.all(
      Array.from({ length: 8 }, () => insert(unused({ host_id: host, created_at: at }))),
    );
    expect(results.filter((r) => r.error === null)).toHaveLength(5);
    expect(results.filter((r) => r.error?.code === INVITE_LIMIT)).toHaveLength(3);
  });

  it("does not let a signed-in or signed-out client run the trigger's function", async () => {
    for (const who of [client(keys.url, keys.anonKey), stack.host.db]) {
      const { error } = await who.rpc("match_invite_cap");
      expect(error).not.toBeNull();
    }
  });
});
