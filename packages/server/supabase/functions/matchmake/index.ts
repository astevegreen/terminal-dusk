// The `matchmake` Edge Function (docs/architecture.md, Decision 5, "Scheduled jobs", Matchmaking; #681): the scheduled
// job calls it every minute to pair open ranked tickets. Only wiring lives here; every decision is in src/matchmake.ts
// and src/sweepEdge.ts, which are tested. A call must present the sweep secret (SWEEP_SECRET).
// The Supabase runtime provides SUPABASE_URL and its key (src/serverKey.ts); none are in the repository.
// It does not log (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { secureInviteRandom } from "../../../src/inviteEdge.ts";
import { requiredEnv, serverKey } from "../../../src/serverKey.ts";
import { SupabaseEntitlementStore } from "../../../src/supabaseEntitlementStore.ts";
import { SupabaseNotifyStore } from "../../../src/supabaseNotifyStore.ts";
import { SupabaseSeekStore } from "../../../src/supabaseSeekStore.ts";
import { matchmakeFetchHandler } from "../../../src/sweepEdge.ts";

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
const { matchId, seed } = secureInviteRandom();

// Unset or empty, the function refuses every call.
const sweepSecret = runtime.Deno.env.get("SWEEP_SECRET") ?? "";

runtime.Deno.serve(
  matchmakeFetchHandler(
    {
      matchmake: {
        seeks: new SupabaseSeekStore(db),
        entitlements: new SupabaseEntitlementStore(db),
        notify: new SupabaseNotifyStore(db),
        matchId,
        seed,
      },
      sweepSecret,
      now: () => Date.now(),
    },
    (body, init) => new runtime.Response(body, init),
  ),
);
