// Shared by the scheduled-job migration tests (migrations/sweepJobs.test.ts, migrations/expireReplays.test.ts): on the
// local Supabase stack, a signed-out client is refused each of the given database functions.
import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { PERMISSION_DENIED } from "./rlsCatalogue.ts";

/** One test per call: the database refuses it to `anon` with "permission denied", and gives nothing back. */
export function signedOutMayNotRun(
  anon: SupabaseClient,
  calls: readonly (readonly [fn: string, args: Record<string, string>])[],
): void {
  it.each(calls)(
    "a signed-out client may not run %s",
    async (fn, args) => {
      const { data, error } = await anon.rpc(fn, args);
      expect(data).toBeNull();
      expect(error?.code).toBe(PERMISSION_DENIED);
    },
    60_000,
  );
}
