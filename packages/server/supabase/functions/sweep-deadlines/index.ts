// The `sweep-deadlines` Edge Function (docs/architecture.md, Decision 5, "Scheduled jobs"): the scheduled job
// calls it every minute to apply every passed deadline. Only wiring lives here; every decision is in
// src/sweepEdge.ts and src/sweepDeadlines.ts, which are tested. A call must present the sweep secret (SWEEP_SECRET).
// The Supabase runtime provides SUPABASE_URL and its key (src/serverKey.ts); none are in the repository.
// It does not log (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { Ruleset } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { sweepDeadlinesFunctionDeps } from "../../../src/functionDeps.ts";
import { requiredEnv, serverKey } from "../../../src/serverKey.ts";
import { sweepDeadlinesFetchHandler } from "../../../src/sweepEdge.ts";

// The server's tsconfig has no Deno or DOM types, so the few runtime globals used are described here.
type DenoRuntime = {
  env: { get(name: string): string | undefined };
  serve(handler: (request: FetchRequest) => Promise<unknown>): unknown;
};
type ResponseClass = new (...args: Parameters<MakeResponse<unknown>>) => unknown;
const runtime = globalThis as unknown as { Deno: DenoRuntime; Response: ResponseClass };

/** The rulesets this server runs: the same list as `submit` (Decision 5, "Ruleset compatibility window"). */
const RULESETS: Ruleset[] = [firstDeckRuleset];

const db = createClient(requiredEnv(runtime.Deno.env, "SUPABASE_URL"), serverKey(runtime.Deno.env), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// Unset or empty, the function refuses every call.
const sweepSecret = runtime.Deno.env.get("SWEEP_SECRET") ?? "";

runtime.Deno.serve(
  sweepDeadlinesFetchHandler(
    sweepDeadlinesFunctionDeps(db, { rulesets: RULESETS, sweepSecret, now: () => Date.now() }),
    (body, init) => new runtime.Response(body, init),
  ),
);
