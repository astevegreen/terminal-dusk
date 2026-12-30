// The `replay` Edge Function (docs/architecture.md, Decision 5; #811): a finished game's replay, both hands at every
// step, for its players and anyone with its watch link, signed in or not, for 5 days after it ends (a Full Game owner's last 5 for longer). Only wiring
// lives here; every decision is in src/replayHandler.ts, src/replayEdge.ts and src/functionDeps.ts, which are tested.
// The Supabase runtime provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY; none are in the repository.
// It logs match ids and codes only (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { Ruleset } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { replayFunctionDeps } from "../../../src/functionDeps.ts";
import { replayFetchHandler } from "../../../src/replayEdge.ts";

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

/** The rulesets this server runs: the same list as `submit` (Decision 5, "Ruleset compatibility window"). */
const RULESETS: Ruleset[] = [firstDeckRuleset];

const required = (name: string): string => {
  const value = runtime.Deno.env.get(name);
  if (!value) throw new Error(`The ${name} environment variable is not set.`);
  return value;
};

const db = createClient(required("SUPABASE_URL"), required("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

runtime.Deno.serve(
  replayFetchHandler(
    replayFunctionDeps(db, {
      rulesets: RULESETS,
      now: () => Date.now(),
      log: (line) => runtime.console.log(line),
    }),
    (body, init) => new runtime.Response(body, init),
  ),
);
