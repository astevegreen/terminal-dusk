// The timed jobs' own secret (20261231010000_sweep_secret.sql) and the clean-up of the job history
// (20261231020000_job_history.sql). The text checks always run; the rest run on the local Supabase stack, where
// `pnpm test:migrations` applies every migration to an empty database first. Without a running local stack, one
// test says so and how to start it.
import { describe, expect, it } from "vitest";
import HISTORY from "../../supabase/migrations/20261231020000_job_history.sql?raw";
import SECRET from "../../supabase/migrations/20261231010000_sweep_secret.sql?raw";
import { signedOutMayNotRun } from "../test/signedOutCalls.ts";
import { sqlCode } from "../test/sqlCode.ts";
import { onLocalStack } from "../test/stack.ts";
import { client } from "./localStack.ts";

const JOBS = ["sweep-deadlines", "sweep-turn-alerts", "matchmake", "expire-replays"];

describe("the sweep secret migration's text", () => {
  it("call_sweep stays a security definer with an empty search path, for the same four functions", () => {
    expect(SECRET).toMatch(
      /create or replace function public\.call_sweep\(p_function text\)\s+returns text\s+language plpgsql\s+security definer\s+set search_path = ''/,
    );
    const names = JOBS.map((name) => `'${name}'`).join(", ");
    expect(SECRET).toContain(`p_function not in (${names})`);
  });

  it("sends the sweep_secret Vault secret in its own header, and no project key at all", () => {
    expect(SECRET).toMatch(/into v_url from vault\.decrypted_secrets s where s\.name = 'project_url'/);
    expect(SECRET).toMatch(/into v_secret from vault\.decrypted_secrets s where s\.name = 'sweep_secret'/);
    expect(SECRET).toContain("'x-sweep-secret', v_secret");
    expect(sqlCode(SECRET)).not.toMatch(/service_role_key|authorization|bearer/i);
  });

  it("posts nothing while either secret is missing or empty", () => {
    expect(SECRET).toMatch(/if v_url = '' or v_secret = '' then\s+return 'unconfigured';/);
    expect(SECRET.indexOf("return 'unconfigured'")).toBeLessThan(SECRET.indexOf("perform net.http_post("));
  });
});

describe("the job history migration's text", () => {
  it("clears once a day, by name, only runs more than 7 days old", () => {
    expect(HISTORY).toContain(
      "select cron.schedule('clear-job-history', '0 4 * * *', $$select public.clear_job_history()$$);",
    );
    expect(HISTORY.match(/cron\.schedule\(/g)).toHaveLength(1);
    expect(sqlCode(HISTORY).match(/\bdelete from [^;]*;/g)).toEqual([
      "delete from cron.job_run_details d where coalesce(d.end_time, d.start_time) < pg_catalog.now() - interval '7 days';",
    ]);
  });
});

describe.each([
  ["call_sweep(text)", SECRET],
  ["clear_job_history()", HISTORY],
])("%s", (fn, sql) => {
  it("may be run only by the service role, and its migration writes no address or key", () => {
    expect(sql).toContain(`revoke execute on function public.${fn} from public, anon, authenticated;`);
    expect(sql).toContain(`grant execute on function public.${fn} to service_role;`);
    expect(sql.split("\n").filter((line) => line.startsWith("grant "))).toHaveLength(1);
    expect(sql).not.toMatch(/https?:\/\/|\.supabase\.co|eyJ[\w-]{10}|sb_(secret|publishable)_/);
  });
});

await onLocalStack("the timed jobs' secret and history on the local Supabase stack", (keys) => {
  const service = client(keys.url, keys.serviceKey);
  const anon = client(keys.url, keys.anonKey);

  it("call_sweep answers 'unconfigured' for each job while no Vault secrets exist, and refuses other names", async () => {
    for (const name of JOBS) {
      expect(await service.rpc("call_sweep", { p_function: name })).toMatchObject({
        data: "unconfigured",
        error: null,
      });
    }
    expect((await service.rpc("call_sweep", { p_function: "other" })).error).not.toBeNull();
  }, 60_000);

  it("clear_job_history may delete from pg_cron's history, and leaves nothing for a second run to clear", async () => {
    // A stack kept for weeks may have old runs to clear the first time.
    expect(await service.rpc("clear_job_history")).toMatchObject({ data: expect.any(Number), error: null });
    expect(await service.rpc("clear_job_history")).toMatchObject({ data: 0, error: null });
  }, 60_000);

  signedOutMayNotRun(anon, [
    ["call_sweep", { p_function: "matchmake" }],
    ["clear_job_history", {}],
  ]);
});
