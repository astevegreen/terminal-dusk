// The replay clean-up migration (supabase/migrations/20261203000000_expire_replays.sql, #862). The text checks always
// run; the rest run on the local Supabase stack, where `pnpm test:migrations` applies every migration to an empty
// database first. They prove the job runs once a day, exactly once, that call_sweep now also allows it and still
// posts nothing without Vault secrets, and that clients may run neither function. Without a running local stack,
// one test says so and how to start it.
import { describe, expect, it } from "vitest";
import MIGRATION from "../../supabase/migrations/20261203000000_expire_replays.sql?raw";
import { onLocalStack } from "../test/stack.ts";
import { client } from "./localStack.ts";

const PERMISSION_DENIED = "42501";
const DAILY = "30 3 * * *";
const COMMAND = "select public.call_sweep('expire-replays')";
/** The migration's lines, trimmed and lower-cased, comments left out. */
const lines = MIGRATION.split("\n")
  .map((line) => line.trim().toLowerCase())
  .filter((line) => !line.startsWith("--"));

describe("the replay clean-up migration's text", () => {
  it("schedules the expire-replays job by name once a day, exactly once, with only a call_sweep command", () => {
    expect(MIGRATION).toContain(`select cron.schedule('expire-replays', '${DAILY}', $$${COMMAND}$$);`);
    expect(MIGRATION.match(/cron\.schedule\(/g)).toHaveLength(1);
  });

  it("call_sweep stays a security definer with an empty search path, now also allowing expire-replays", () => {
    expect(MIGRATION).toMatch(
      /create or replace function public\.call_sweep\(p_function text\)\s+returns text\s+language plpgsql\s+security definer\s+set search_path = ''/,
    );
    expect(MIGRATION).toContain(
      "p_function not in ('sweep-deadlines', 'sweep-turn-alerts', 'matchmake', 'expire-replays')",
    );
    expect(MIGRATION).toContain("return 'unconfigured';");
  });

  it("only the service role may run call_sweep and expire_replays_job, and no policy is made", () => {
    for (const fn of ["public.call_sweep(text)", "public.expire_replays_job()"]) {
      expect(MIGRATION).toContain(`revoke execute on function ${fn} from public, anon, authenticated;`);
      expect(MIGRATION).toContain(`grant execute on function ${fn} to service_role;`);
    }
    const grants = lines.filter((line) => line.startsWith("grant "));
    expect(grants.length).toBeGreaterThan(0);
    expect(grants.every((line) => line.endsWith(" to service_role;"))).toBe(true);
    expect(MIGRATION.toLowerCase()).not.toContain("create policy");
  });

  it("deletes nothing itself: no delete, drop or truncate, and nothing on storage tables", () => {
    expect(lines.filter((line) => /^(delete|drop|truncate) /.test(line))).toEqual([]);
    expect(MIGRATION).not.toMatch(/storage\.objects/i);
  });

  it("writes no literal url or key", () => {
    expect(MIGRATION).not.toMatch(/https?:\/\//i);
    expect(MIGRATION).not.toMatch(/\.supabase\.co/i);
    expect(MIGRATION).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
    expect(MIGRATION).not.toMatch(/sb_(secret|publishable)_/);
  });
});

await onLocalStack("replay clean-up migration on the local Supabase stack", (keys) => {
  const service = client(keys.url, keys.serviceKey);
  const anon = client(keys.url, keys.anonKey);

  it("expire_replays_job finds exactly one job, once a day, calling call_sweep", async () => {
    const { data, error } = await service.rpc("expire_replays_job");
    expect(error).toBeNull();
    expect(data).toEqual([{ jobname: "expire-replays", schedule: DAILY, command: COMMAND }]);
  }, 60_000);

  it("call_sweep accepts expire-replays and returns 'unconfigured' while no Vault secrets exist", async () => {
    const { data, error } = await service.rpc("call_sweep", { p_function: "expire-replays" });
    expect(error).toBeNull();
    expect(data).toBe("unconfigured");
  }, 60_000);

  it("call_sweep still accepts the earlier jobs and refuses other names", async () => {
    for (const name of ["sweep-deadlines", "sweep-turn-alerts", "matchmake"]) {
      expect((await service.rpc("call_sweep", { p_function: name })).data).toBe("unconfigured");
    }
    const { data, error } = await service.rpc("call_sweep", { p_function: "other" });
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  }, 60_000);

  it.each([
    ["call_sweep", { p_function: "expire-replays" }],
    ["expire_replays_job", {}],
  ] as const)(
    "a signed-out client may not run %s",
    async (fn, args) => {
      const { data, error } = await anon.rpc(fn, args);
      expect(data).toBeNull();
      expect(error?.code).toBe(PERMISSION_DENIED);
    },
    60_000,
  );
});
