#!/usr/bin/env node
// Counts the online matches still being played under each ruleset and, only when told to, ends the ones on an older
// ruleset with no winner. docs/workflow.md, "Releasing a rules change", says when, and what the owner must agree to
// first. Run it from a checkout of the commit whose server functions are deployed:
//
//   node packages/server/scripts/end-old-matches.mjs
//   node packages/server/scripts/end-old-matches.mjs --end <ruleset id> --expect <number of matches>
//
// It reads SUPABASE_URL and SUPABASE_SECRET_KEY from the environment (owner-target.mjs lists the other names it
// takes), prints which project that is, and never prints the key. The work is in src/endOldMatches.ts, which is tested.
import { createClient } from "@supabase/supabase-js";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { runEndOldMatches } from "../src/endOldMatches.ts";
import { keyFetch, ownerTarget } from "./owner-target.mjs";
import { SupabaseStore } from "../src/supabaseStore.ts";

const target = ownerTarget(process.env, "secret");
if ("refusal" in target) {
  console.error(target.refusal);
  process.exitCode = 1;
} else {
  console.log(`Project: ${target.host}`);
  const db = createClient(target.url, target.key, {
    global: { fetch: keyFetch(target.key, fetch) },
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
