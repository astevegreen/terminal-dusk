// Row-level security for the database functions, on the local Supabase stack: the counterpart of
// rlsCatalogue.test.ts for the functions the API exposes at /rest/v1/rpc/. Only the server calls them, with the
// service role, so every one must refuse a client outright (Postgres lets anyone run a new function until its
// migration revokes that). The test lists every function the API describes and fails when one is missing from
// FUNCTIONS, so a new function must be added here and must revoke execute from clients. Then a signed-in player and a signed-out client calling
// each one are refused with "permission denied" before it runs.
// Without a running local stack, one test says so and how to start it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it } from "vitest";
import { client, type StackKeys } from "./localStack.ts";
import { cleanUp, makeUser, onLocalStack } from "../test/stack.ts";
import type { TestUser } from "../test/stack.ts";

const PERMISSION_DENIED = "42501";

/** Every function the API exposes. Only the server (the service role) may run any of them. */
const FUNCTIONS = [
  "accept_invite",
  "account_exists",
  "call_sweep",
  "chargeback_receipt",
  "claim_checkout",
  "clear_job_history",
  "close_account",
  "commit_match",
  "create_invite",
  "create_seek",
  "expire_replays_job",
  "grant_receipt",
  "grant_unmatched_receipt",
  "kept_replays",
  "matchmake_job",
  "online_game_count",
  "pair_seeks",
  "queue_turn_alerts",
  "redeem_gift_code",
  "reverse_chargeback",
  "revoke_receipt",
  "sweep_jobs",
];

type Description = { paths?: Record<string, { post?: { parameters?: { schema?: { properties?: object } }[] } }> };

// The server package has no DOM types, so the runtime's fetch is typed here for the one call below.
type Reply = { ok: boolean; status: number; json(): Promise<unknown> };
const fetchFn = (
  globalThis as unknown as {
    fetch: (url: string, init: { headers: Record<string, string> }) => Promise<Reply>;
  }
).fetch;

/** Each function in the stack's API description (PostgREST's OpenAPI root, read with the service key), with the
 * names of its arguments. */
async function exposedFunctions(keys: StackKeys): Promise<Map<string, string[]>> {
  const response = await fetchFn(`${keys.url}/rest/v1/`, {
    headers: { apikey: keys.serviceKey, Authorization: `Bearer ${keys.serviceKey}` },
  });
  if (!response.ok) throw new Error(`the API description did not load: HTTP ${response.status}`);
  const description = (await response.json()) as Description;
  const functions = new Map<string, string[]>();
  for (const [path, item] of Object.entries(description.paths ?? {})) {
    if (!path.startsWith("/rpc/")) continue;
    const body = item.post?.parameters?.find((p) => p.schema?.properties)?.schema?.properties ?? {};
    functions.set(path.slice("/rpc/".length), Object.keys(body));
  }
  return functions;
}

await onLocalStack("database functions refuse every client on the local Supabase stack", (keys) => {
  let player: TestUser | undefined;
  let signedOut: SupabaseClient | undefined;
  let service: SupabaseClient | undefined;
  let functions = new Map<string, string[]>();

  beforeAll(async () => {
    service = client(keys.url, keys.serviceKey);
    player = await makeUser(keys, service, "rls-functions");
    signedOut = client(keys.url, keys.anonKey);
    functions = await exposedFunctions(keys);
  }, 60_000);

  afterAll(async () => {
    if (service) await cleanUp(service, [], player ? [player] : []);
  }, 60_000);

  it("the API exposes exactly the functions in FUNCTIONS, so a new function must be listed here", () => {
    expect([...functions.keys()].toSorted()).toEqual(FUNCTIONS);
  });

  it.each(FUNCTIONS)("%s: a signed-in player and a signed-out client are refused before it runs", async (name) => {
    // Every argument is given, as null, so the call reaches the function itself: a missing argument would be
    // refused as "no such function" before the permission check, and prove nothing.
    const args = Object.fromEntries((functions.get(name) ?? []).map((arg) => [arg, null]));
    for (const [who, db] of [
      ["player", player!.db],
      ["signed out", signedOut!],
    ] as const) {
      const { error } = await db.rpc(name, args);
      expect(error?.code, `${who} calling ${name}`).toBe(PERMISSION_DENIED);
    }
  });
});
