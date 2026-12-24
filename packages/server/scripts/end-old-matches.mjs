#!/usr/bin/env node
// Counts the online matches still being played under each ruleset and, only when told to, ends the ones on an older
// ruleset with no winner. docs/workflow.md, "Releasing a rules change", says when, and what the owner must agree to
// first. Run it from a checkout of the commit whose server functions are deployed:
//
//   node packages/server/scripts/end-old-matches.mjs
//   node packages/server/scripts/end-old-matches.mjs --end <ruleset id> --expect <number of matches>
//
// It reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment (or API_URL and SERVICE_ROLE_KEY, the names
// `supabase status -o env` prints) and never prints the key. The work is in src/endOldMatches.ts, which is tested.
import { createClient } from "@supabase/supabase-js";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { runEndOldMatches } from "../src/endOldMatches.ts";
import { SupabaseStore } from "../src/supabaseStore.ts";

const url = process.env.SUPABASE_URL ?? process.env.API_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY;
if (!url || !key || !URL.canParse(url)) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (the service role key, never a client key).");
  process.exitCode = 1;
} else {
  console.log(`Project: ${new URL(url).host}`);
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  process.exitCode = await runEndOldMatches(process.argv.slice(2), {
    store: new SupabaseStore(db),
    current: firstDeckRuleset.id,
    now: () => Date.now(),
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  });
}
