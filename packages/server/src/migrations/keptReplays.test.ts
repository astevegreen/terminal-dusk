// The kept replays migration (supabase/migrations/20261230000000_kept_replays.sql): which finished games are among an
// owner's last 5. The text checks always run; the rest run on the local Supabase stack, where `pnpm test:migrations`
// applies every migration to an empty database first. What the function answers is the ReplayEndStore contract
// (test/contracts/replayEndStore.ts), run on the same stack. Without a running local stack, one test says so and how to
// start it.
import { RULES_CHANGED_REASON, VOID_REASON } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import MIGRATION from "../../supabase/migrations/20261230000000_kept_replays.sql?raw";
import { onLocalStack } from "../test/stack.ts";
import { client } from "./localStack.ts";

const SIGNATURE = "public.kept_replays(text[], integer)";

describe("the kept replays migration's text", () => {
  it("only the service role may run kept_replays, which changes nothing and has an empty search path", () => {
    expect(MIGRATION).toContain(`revoke execute on function ${SIGNATURE} from public, anon, authenticated;`);
    expect(MIGRATION).toContain(`grant execute on function ${SIGNATURE} to service_role;`);
    expect(MIGRATION.match(/^grant /gm)).toHaveLength(1);
    expect(MIGRATION).toMatch(/stable\s+security invoker\s+set search_path = ''/);
  });

  it("names the host's two reasons for a voided game each time it looks at finished games", () => {
    const voided = `not in ('${VOID_REASON}', '${RULES_CHANGED_REASON}')`;
    expect(MIGRATION.split(voided)).toHaveLength(3);
  });
});

await onLocalStack("the kept replays migration on the local Supabase stack", (keys) => {
  it("the service role may run kept_replays, and an unknown match is not kept (rlsFunctions.test.ts: no client may)", async () => {
    const service = client(keys.url, keys.serviceKey);
    const { data, error } = await service.rpc("kept_replays", { p_match_ids: ["no-such-match"], p_keep: 5 });
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});
