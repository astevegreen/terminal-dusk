// The `delete-account` Edge Function (docs/architecture.md, "Accounts and purchases"; #744): a signed-in player deletes
// their own account. Only wiring lives here; every decision is in src/deleteAccountHandler.ts, which is tested.
// The Supabase runtime provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY; none are in the repository.
// It logs outcomes, error codes and match ids only: never a token or a player id (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { Ruleset } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { handleDeleteAccount } from "../../../src/deleteAccountHandler.ts";
import { serveFetch } from "../../../src/edge.ts";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { deleteAccountFunctionDeps } from "../../../src/functionDeps.ts";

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

const required = (name: string): string => {
  const value = runtime.Deno.env.get(name);
  if (!value) throw new Error(`The ${name} environment variable is not set.`);
  return value;
};

const db = createClient(required("SUPABASE_URL"), required("SUPABASE_SERVICE_ROLE_KEY"), {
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
