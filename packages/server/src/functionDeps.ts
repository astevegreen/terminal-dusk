// The deps the submit, sweep-deadlines, expire-replays, replay, invite, redeem and delete-account Edge Functions serve
// with, built from one service-role client. Kept here, not in the Deno entries, so what they wire is tested (functionDeps.test.ts): above
// all the notify store, without which no turn alert is ever queued, and the archive store (#811).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Ruleset } from "@terminal-dusk/engine";
import { mayReadReplay } from "./archive.ts";
import type { DeleteAccountDeps } from "./deleteAccountHandler.ts";
import { supabaseAuthenticate } from "./edge.ts";
import type { InviteDeps } from "./invite.ts";
import type { InviteHandlerDeps } from "./inviteHandler.ts";
import type { RedeemHandlerDeps } from "./redeemHandler.ts";
import type { ReplayHandlerDeps } from "./replayHandler.ts";
import { createReplayRebuilds } from "./replayRebuilds.ts";
import type { SeekHandlerDeps } from "./seekHandler.ts";
import type { SubmitHandlerDeps } from "./submitHandler.ts";
import { SupabaseAccountStore } from "./supabaseAccountStore.ts";
import { SupabaseArchiveStore } from "./supabaseArchiveStore.ts";
import { SupabaseEntitlementStore } from "./supabaseEntitlementStore.ts";
import { SupabaseGiftCodeStore } from "./supabaseGiftCodeStore.ts";
import { SupabaseInviteStore } from "./supabaseInviteStore.ts";
import { SupabaseNotifyStore } from "./supabaseNotifyStore.ts";
import { SupabaseSeekStore } from "./supabaseSeekStore.ts";
import { SupabaseStore } from "./supabaseStore.ts";
import type { ExpireReplaysDeps, SweepDeadlinesDeps } from "./sweepEdge.ts";

/** The submit function's deps: the rulesets it runs, the clock and its logger (match ids and seqs only). */
export function submitFunctionDeps(
  db: SupabaseClient,
  runtime: { rulesets: readonly Ruleset[]; now: () => number; log: (line: string) => void },
): SubmitHandlerDeps {
  return {
    store: new SupabaseStore(db),
    notify: new SupabaseNotifyStore(db),
    archives: new SupabaseArchiveStore(db),
    ruleset: (id) => runtime.rulesets.find((ruleset) => ruleset.id === id),
    authenticate: supabaseAuthenticate(db),
    now: runtime.now,
    log: runtime.log,
  };
}

/** The delete-account function's deps (#744): submit's own, to resign the player's matches, the account store, and which replays an opponent keeps. */
export function deleteAccountFunctionDeps(
  db: SupabaseClient,
  runtime: { rulesets: readonly Ruleset[]; now: () => number; log: (line: string) => void },
): DeleteAccountDeps {
  return { ...submitFunctionDeps(db, runtime), accounts: new SupabaseAccountStore(db), ends: new SupabaseStore(db) };
}

/** The sweep-deadlines function's deps: the rulesets it runs, the service role key callers must present, the clock. */
export function sweepDeadlinesFunctionDeps(
  db: SupabaseClient,
  runtime: { rulesets: readonly Ruleset[]; serviceKey: string; now: () => number },
): SweepDeadlinesDeps {
  return {
    store: new SupabaseStore(db),
    archives: new SupabaseArchiveStore(db),
    notify: new SupabaseNotifyStore(db),
    rulesetFor: (id) => runtime.rulesets.find((ruleset) => ruleset.id === id) ?? null,
    serviceKey: runtime.serviceKey,
    now: runtime.now,
  };
}

/**
 * The expire-replays function's deps (#862): it deletes from the Supabase archive store, reads game ends from
 * SupabaseStore, checks the service role key, and logs counts and match ids only.
 */
export function expireReplaysFunctionDeps(
  db: SupabaseClient,
  runtime: { serviceKey: string; now: () => number; log: (line: string) => void },
): ExpireReplaysDeps {
  return {
    archives: new SupabaseArchiveStore(db),
    ends: new SupabaseStore(db),
    serviceKey: runtime.serviceKey,
    now: runtime.now,
    log: runtime.log,
  };
}

/** The replay function's deps (#811): who may read is `mayReadReplay`; the logger gets match ids and codes only. */
export function replayFunctionDeps(
  db: SupabaseClient,
  runtime: { rulesets: readonly Ruleset[]; now: () => number; log: (line: string) => void },
): ReplayHandlerDeps {
  return {
    store: new SupabaseStore(db),
    archives: new SupabaseArchiveStore(db),
    ends: new SupabaseStore(db),
    ruleset: (id) => runtime.rulesets.find((ruleset) => ruleset.id === id),
    mayRead: mayReadReplay,
    rebuilds: createReplayRebuilds({ now: runtime.now }),
    authenticate: supabaseAuthenticate(db),
    now: runtime.now,
    log: runtime.log,
  };
}

/** The invite function's deps: the clock and the secure random parts (`secureInviteRandom`). */
export function inviteFunctionDeps(
  db: SupabaseClient,
  runtime: { now: () => number; random: Pick<InviteDeps, "matchId" | "seed" | "randomHostSide"> },
): InviteHandlerDeps {
  return {
    invites: new SupabaseInviteStore(db),
    entitlements: new SupabaseEntitlementStore(db),
    notify: new SupabaseNotifyStore(db),
    ...runtime.random,
    authenticate: supabaseAuthenticate(db),
    now: runtime.now,
  };
}

/** The seek function's deps: the ticket store, the entitlements and ratings it reads, the clock and a ticket id source. */
export function seekFunctionDeps(
  db: SupabaseClient,
  runtime: { now: () => number; ticketId: () => string },
): SeekHandlerDeps {
  return {
    seeks: new SupabaseSeekStore(db),
    entitlements: new SupabaseEntitlementStore(db),
    matches: new SupabaseStore(db),
    ticketId: runtime.ticketId,
    authenticate: supabaseAuthenticate(db),
    now: runtime.now,
  };
}

/** The redeem function's deps: the gift code store on the same client, the clock and its logger (outcomes only). */
export function redeemFunctionDeps(
  db: SupabaseClient,
  runtime: { now: () => number; log: (line: string) => void },
): RedeemHandlerDeps {
  return { codes: new SupabaseGiftCodeStore(db), authenticate: supabaseAuthenticate(db), ...runtime };
}
