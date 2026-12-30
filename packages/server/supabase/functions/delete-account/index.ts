// The `delete-account` Edge Function (docs/architecture.md, "Accounts and purchases"; #744): a signed-in player deletes
// their own account. Only wiring lives here; every decision is in src/deleteAccountHandler.ts, which is tested.
// The Supabase runtime provides SUPABASE_URL and its key (src/serverKey.ts); none are in the repository.
// It logs outcomes, error codes and match ids only: never a token or a player id (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { Ruleset } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { handleDeleteAccount } from "../../../src/deleteAccountHandler.ts";
import { serveFetch } from "../../../src/edge.ts";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { deleteAccountFunctionDeps } from "../../../src/functionDeps.ts";
import { requiredEnv, serverKey } from "../../../src/serverKey.ts";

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

/** The rulesets this server runs, as in the submit function: a match on any other cannot be ended. */
const RULESETS: Ruleset[] = [firstDeckRuleset];

const db = createClient(requiredEnv(runtime.Deno.env, "SUPABASE_URL"), serverKey(runtime.Deno.env), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const deps = deleteAccountFunctionDeps(db, {
  rulesets: RULESETS,
  now: () => Date.now(),
  log: (line) => runtime.console.log(line),
});

runtime.Deno.serve(
  serveFetch(
    (request) => handleDeleteAccount(deps, request),
    (body, init) => new runtime.Response(body, init),
  ),
);
