// The `expire-replays` Edge Function (docs/architecture.md, Decision 5; #811 criterion 18, #862): the scheduled job
// calls it once a day to delete every stored replay whose game ended more than 5 days ago, but for a Full Game owner's last 5. Only wiring lives here;
// every decision is in src/expireReplays.ts, src/sweepEdge.ts and src/functionDeps.ts, which are tested. A call must
// present the sweep secret (SWEEP_SECRET). The Supabase runtime provides SUPABASE_URL and its key (src/serverKey.ts); none are
// in the repository. It logs counts and match ids only (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { expireReplaysFunctionDeps } from "../../../src/functionDeps.ts";
import { requiredEnv, serverKey } from "../../../src/serverKey.ts";
import { expireReplaysFetchHandler } from "../../../src/sweepEdge.ts";

// The server's tsconfig has no Deno or DOM types, so the few runtime globals used are described here.
type DenoRuntime = {
  env: { get(name: string): string | undefined };
  serve(handler: (request: FetchRequest) => Promise<unknown>): unknown;
};
type ResponseClass = new (...args: Parameters<MakeResponse<unknown>>) => unknown;
const runtime = globalThis as unknown as {
  Deno: DenoRuntime;
  Response: ResponseClass;
  console: { log(line: string): void };
};

const db = createClient(requiredEnv(runtime.Deno.env, "SUPABASE_URL"), serverKey(runtime.Deno.env), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// Unset or empty, the function refuses every call.
const sweepSecret = runtime.Deno.env.get("SWEEP_SECRET") ?? "";

runtime.Deno.serve(
  expireReplaysFetchHandler(
    expireReplaysFunctionDeps(db, { sweepSecret, now: () => Date.now(), log: (line) => runtime.console.log(line) }),
    (body, init) => new runtime.Response(body, init),
  ),
);
