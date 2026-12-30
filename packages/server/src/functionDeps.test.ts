// The deps the Edge Functions serve with. The Deno entries only call these, so what they wire is checked here:
// above all that submit and invite pass a notify store, or no turn alert is ever queued in production, and that
// submit, sweep-deadlines and replay pass the archive store, or no replay is ever stored (#811).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { mayReadReplay } from "./archive.ts";
import {
  deleteAccountFunctionDeps,
  expireReplaysFunctionDeps,
  inviteFunctionDeps,
  redeemFunctionDeps,
  replayFunctionDeps,
  submitFunctionDeps,
  sweepDeadlinesFunctionDeps,
} from "./functionDeps.ts";
import { SupabaseAccountStore } from "./supabaseAccountStore.ts";
import { SupabaseArchiveStore } from "./supabaseArchiveStore.ts";
import { SupabaseEntitlementStore } from "./supabaseEntitlementStore.ts";
import { SupabaseGiftCodeStore } from "./supabaseGiftCodeStore.ts";
import { SupabaseInviteStore } from "./supabaseInviteStore.ts";
import { SupabaseNotifyStore } from "./supabaseNotifyStore.ts";
import { SupabaseStore } from "./supabaseStore.ts";

// Building the deps makes no call, so a stand-in client with nothing in it is enough.
const db = {} as unknown as SupabaseClient;
const ruleset = { id: "first-deck" } as unknown as Ruleset;

describe("submitFunctionDeps", () => {
  const deps = submitFunctionDeps(db, { rulesets: [ruleset], now: () => 7, log: () => {} });

  it("queues turn alerts: it passes a notify store on the same client", () => {
    expect(deps.notify).toBeInstanceOf(SupabaseNotifyStore);
  });

  it("saves through SupabaseStore and finds only the rulesets it was given", () => {
    expect(deps.store).toBeInstanceOf(SupabaseStore);
    expect(deps.ruleset("first-deck" as Ruleset["id"])).toBe(ruleset);
    expect(deps.ruleset("unknown" as Ruleset["id"])).toBeUndefined();
    expect(deps.now()).toBe(7);
  });

  it("stores a finished game's replay: it passes the Supabase archive store (#811, criterion 9)", () => {
    expect(deps.archives).toBeInstanceOf(SupabaseArchiveStore);
  });
});

describe("sweepDeadlinesFunctionDeps", () => {
  const deps = sweepDeadlinesFunctionDeps(db, { rulesets: [ruleset], sweepSecret: "key", now: () => 5 });

  it("stores the replay of a game it ends: it passes the Supabase archive store (#811, criterion 9)", () => {
    expect(deps.archives).toBeInstanceOf(SupabaseArchiveStore);
  });

  it("queues a stand-in step's turn alerts: it passes the Supabase notify store (#1169)", () => {
    expect(deps.notify).toBeInstanceOf(SupabaseNotifyStore);
  });

  it("sweeps SupabaseStore with the given key, clock and rulesets", () => {
    expect(deps.store).toBeInstanceOf(SupabaseStore);
    expect(deps.sweepSecret).toBe("key");
    expect(deps.now()).toBe(5);
    expect(deps.rulesetFor("first-deck" as Ruleset["id"])).toBe(ruleset);
    expect(deps.rulesetFor("unknown" as Ruleset["id"])).toBeNull();
  });
});

describe("replayFunctionDeps", () => {
  const log = () => {};
  const deps = replayFunctionDeps(db, { rulesets: [ruleset], now: () => 13, log });

  it("reads and rebuilds through the Supabase archive and match stores (#811, criterion 9)", () => {
    expect(deps.archives).toBeInstanceOf(SupabaseArchiveStore);
    expect(deps.store).toBeInstanceOf(SupabaseStore);
    expect(deps.ends).toBeInstanceOf(SupabaseStore);
  });

  it("lets mayReadReplay decide who may read, with the given rulesets, clock and logger", () => {
    expect(deps.mayRead).toBe(mayReadReplay);
    expect(deps.ruleset("first-deck" as Ruleset["id"])).toBe(ruleset);
    expect(deps.ruleset("unknown" as Ruleset["id"])).toBeUndefined();
    expect(deps.now()).toBe(13);
    expect(deps.log).toBe(log);
  });
});

describe("expireReplaysFunctionDeps (#862)", () => {
  const log = () => {};
  const deps = expireReplaysFunctionDeps(db, { sweepSecret: "key", now: () => 17, log });

  it("deletes from the Supabase archive store, reading game ends from SupabaseStore, with the key, clock and logger", () => {
    expect(deps.archives).toBeInstanceOf(SupabaseArchiveStore);
    expect(deps.ends).toBeInstanceOf(SupabaseStore);
    expect(deps.sweepSecret).toBe("key");
    expect(deps.now()).toBe(17);
    expect(deps.log).toBe(log);
  });
});

describe("deleteAccountFunctionDeps (#744)", () => {
  const deps = deleteAccountFunctionDeps(db, { rulesets: [ruleset], now: () => 19, log: () => {} });

  it("erases through the Supabase account store and resigns matches with all that submit passes", () => {
    expect(deps.accounts).toBeInstanceOf(SupabaseAccountStore);
    expect(deps.store).toBeInstanceOf(SupabaseStore);
    expect(deps.notify).toBeInstanceOf(SupabaseNotifyStore);
    expect(deps.archives).toBeInstanceOf(SupabaseArchiveStore);
    expect(deps.ends).toBeInstanceOf(SupabaseStore);
    expect(deps.ruleset("first-deck" as Ruleset["id"])).toBe(ruleset);
    expect(deps.now()).toBe(19);
  });
});

describe("inviteFunctionDeps", () => {
  const random = { matchId: () => "m", seed: () => "s", randomHostSide: () => "lio" as const };
  const deps = inviteFunctionDeps(db, { now: () => 9, random });

  it("queues the new match's turn alerts on joining: it passes a notify store", () => {
    expect(deps.notify).toBeInstanceOf(SupabaseNotifyStore);
  });

  it("uses the Supabase invite and entitlement stores, the given random parts and clock", () => {
    expect(deps.invites).toBeInstanceOf(SupabaseInviteStore);
    expect(deps.entitlements).toBeInstanceOf(SupabaseEntitlementStore);
    expect([deps.matchId(), deps.seed(), deps.randomHostSide(), deps.now()]).toEqual(["m", "s", "lio", 9]);
  });
});

describe("redeemFunctionDeps", () => {
  const log = () => {};
  const deps = redeemFunctionDeps(db, { now: () => 11, log });

  it("redeems through the Supabase gift code store, with the given clock and logger", () => {
    expect(deps.codes).toBeInstanceOf(SupabaseGiftCodeStore);
    expect(deps.now()).toBe(11);
    expect(deps.log).toBe(log);
  });
});
