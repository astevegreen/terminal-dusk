// The `seen` Edge Function (docs/architecture.md, Decision 5, Notifications): a player's app says it has shown
// them a turn, so no email goes out for it. Only wiring lives here; every decision is in src/seenHandler.ts and
// src/seenEdge.ts, which are tested.
// The Supabase runtime provides SUPABASE_URL and its key (src/serverKey.ts); none are in the repository.
// It does not log (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import { supabaseAuthenticate } from "../../../src/edge.ts";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { seenFetchHandler } from "../../../src/seenEdge.ts";
import { requiredEnv, serverKey } from "../../../src/serverKey.ts";
import { SupabaseNotifyStore } from "../../../src/supabaseNotifyStore.ts";
import { SupabaseStore } from "../../../src/supabaseStore.ts";

// The server's tsconfig has no Deno or DOM types, so the few runtime globals used are described here.
type DenoRuntime = {
  env: { get(name: string): string | undefined };
  serve(handler: (request: FetchRequest) => Promise<unknown>): unknown;
};
type ResponseClass = new (...args: Parameters<MakeResponse<unknown>>) => unknown;
const runtime = globalThis as unknown as { Deno: DenoRuntime; Response: ResponseClass };

const db = createClient(requiredEnv(runtime.Deno.env, "SUPABASE_URL"), serverKey(runtime.Deno.env), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

runtime.Deno.serve(
  seenFetchHandler(
    {
      authenticate: supabaseAuthenticate(db),
      store: new SupabaseStore(db),
      notify: new SupabaseNotifyStore(db),
    },
    (body, init) => new runtime.Response(body, init),
  ),
);
