// The `invite` Edge Function (docs/architecture.md, Decision 5): create, preview and join a private game,
// and list and cancel the player's own open invites. Only wiring lives here; every decision is in src/inviteHandler.ts and src/inviteEdge.ts, which are tested.
// The Supabase runtime provides SUPABASE_URL and its key (src/serverKey.ts); none are in the repository.
// It does not log (.claude/rules/server.md).
import { createClient } from "@supabase/supabase-js";
import type { FetchRequest, MakeResponse } from "../../../src/edge.ts";
import { inviteFunctionDeps } from "../../../src/functionDeps.ts";
import { inviteFetchHandler, secureInviteRandom } from "../../../src/inviteEdge.ts";
import { requiredEnv, serverKey } from "../../../src/serverKey.ts";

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
  inviteFetchHandler(
    inviteFunctionDeps(db, { now: () => Date.now(), random: secureInviteRandom() }),
    (body, init) => new runtime.Response(body, init),
  ),
);
