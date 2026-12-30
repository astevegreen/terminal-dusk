// A free player has one online game at a time, an owner of the Full Game on the stated platform 20 (owner, 27 Dec 2026).
// createInvite looks up the host's entitlements only after the cheaper checks pass, and the store counts their games.
// Joining is in invite.hostEntitlement.test.ts.
import type { Entitlement, MatchRecord, Platform } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import type { EntitlementStore } from "./entitlementStore.ts";
import { createInvite, joinInvite } from "./invite.ts";
import type { CreateInviteRequest, InviteDeps } from "./invite.ts";
import { INVITE_LIFE_MS } from "./inviteStore.ts";
import type { SideMode } from "./inviteStore.ts";
import { fill } from "./test/fillGames.ts";
import { HOST, INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";

const refused = (code: string) => ({ ok: false, error: expect.objectContaining({ code }) });
const RANDOM: SideMode = { mode: "random" };
const create = (deps: InviteDeps, fields: Partial<CreateInviteRequest> = {}) =>
  createInvite(deps, { host: HOST, sides: RANDOM, platform: "web", now: INVITE_NOW, ...fields });

/** An entitlement store that records each player it is asked about and answers with `answer`. */
function spyStore(answer: () => Promise<Entitlement[]>): { store: EntitlementStore; asked: string[] } {
  const asked: string[] = [];
  return {
    store: {
      forPlayer(player) {
        asked.push(player);
        return answer();
      },
    },
    asked,
  };
}

describe("createInvite: a free player has one online game at a time", () => {
  it("a free player's first private game is made; the second is refused with freeGameLimit and stores nothing", async () => {
    const { deps, invites } = inviteWorld();
    expect(await create(deps, { host: JOINER })).toEqual({ ok: true, value: { code: "CODE0001" } });
    const second = await create(deps, { host: JOINER });
    expect(second).toEqual({
      ok: false,
      error: { code: "freeGameLimit", message: expect.stringMatching(/one online game/) },
    });
    expect(await invites.find("CODE0002")).toBeNull();
  });

  it("cancelling the invite, or its expiry after 7 days, frees the place; a running match holds it until it is over", async () => {
    const { deps, invites, matches } = inviteWorld();
    const mine = (now = INVITE_NOW) => create(deps, { host: JOINER, now });
    expect(await mine()).toMatchObject({ ok: true });
    expect(await invites.cancel("CODE0001", JOINER, INVITE_NOW)).toBe("cancelled");
    expect(await mine()).toMatchObject({ ok: true, value: { code: "CODE0002" } });
    expect(await mine(INVITE_NOW + INVITE_LIFE_MS - 1)).toEqual(refused("freeGameLimit"));
    const later = INVITE_NOW + INVITE_LIFE_MS;
    const third = await mine(later);
    if (!third.ok) throw new Error(third.error.code);
    expect(await joinInvite(deps, { code: third.value.code, player: "other-olga", now: later })).toMatchObject({
      ok: true,
    });
    expect(await mine(later + 10 * INVITE_LIFE_MS)).toEqual(refused("freeGameLimit"));
    const running = matches.stored("match-1")!;
    const over = { ...running.record, status: { kind: "over", winner: "lio", reason: "resign" } } as MatchRecord;
    matches.insert("match-1", { ...running, record: over });
    expect(await mine(later + 10 * INVITE_LIFE_MS)).toMatchObject({ ok: true });
  });

  it("an entitlement for another platform gives no more than the one free game", async () => {
    const { deps, entitlements } = inviteWorld();
    await entitlements.grant(JOINER, { platform: "steam", source: "test" });
    expect(await create(deps, { host: JOINER, platform: "ios" })).toMatchObject({ ok: true });
    expect(await create(deps, { host: JOINER, platform: "ios" })).toEqual(refused("freeGameLimit"));
    expect(await create(deps, { host: JOINER, platform: "steam" })).toMatchObject({ ok: true });
  });

  it("an owner may have 20: the twentieth game is made, the next is refused with onlineGameLimit", async () => {
    const { deps, matches } = inviteWorld();
    fill(matches, HOST, 19);
    expect(await create(deps)).toMatchObject({ ok: true });
    const next = await create(deps);
    expect(next).toEqual({
      ok: false,
      error: { code: "onlineGameLimit", message: expect.stringMatching(/20 online games/) },
    });
    expect(await create(deps, { host: "other-olga" })).toMatchObject({ ok: true });
  });

  it("two creates by one free player at once: exactly one is stored", async () => {
    const { deps } = inviteWorld();
    const results = await Promise.all([create(deps, { host: JOINER }), create(deps, { host: JOINER })]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([refused("freeGameLimit")]);
  });

  for (const [name, platform] of [
    ["an unknown platform", "xbox"],
    ["a platform in the wrong case", "Web"],
    ["an empty platform", ""],
    ["a missing platform", undefined],
    ["a number", 1],
    ["null", null],
  ] as [string, unknown][]) {
    it(`${name} is refused as invalidInvite, naming the four platforms, before any lookup`, async () => {
      const { deps, invites } = inviteWorld();
      const spy = spyStore(() => Promise.resolve([{ platform: "web", source: "test" }]));
      const made = await create({ ...deps, entitlements: spy.store }, { platform: platform as Platform });
      expect(made).toEqual(refused("invalidInvite"));
      const message = made.ok ? "" : (made.error.message ?? "");
      for (const known of ["web", "steam", "ios", "android"]) expect(message).toContain(known);
      expect(spy.asked).toEqual([]);
      expect(await invites.find("CODE0001")).toBeNull();
    });
  }

  it("checks signed in, then time, then platform, then side mode, and looks up entitlements only after them", async () => {
    const { deps } = inviteWorld();
    const spy = spyStore(() => Promise.resolve([]));
    const spied = { ...deps, entitlements: spy.store };
    const badSides = { mode: "nope" } as unknown as SideMode;
    const bad = { sides: badSides, platform: "xbox" as Platform, now: -1 };
    expect(await create(spied, { ...bad, host: "" })).toEqual(refused("notSignedIn"));
    expect(await create(spied, bad)).toEqual(refused("invalidTime"));
    const platformRefusal = await create(spied, { ...bad, now: INVITE_NOW });
    expect(platformRefusal).toEqual(refused("invalidInvite"));
    expect(JSON.stringify(platformRefusal)).toContain("android");
    const sidesRefusal = await create(spied, { sides: badSides });
    expect(sidesRefusal).toEqual(refused("invalidInvite"));
    expect(JSON.stringify(sidesRefusal)).toContain("side mode");
    expect(spy.asked).toEqual([]);
    expect(await create(spied, { host: JOINER })).toMatchObject({ ok: true });
    expect(spy.asked).toEqual([JOINER]);
  });

  it("a throwing entitlement store gives storageFailed with none of the thrown text, and stores nothing", async () => {
    const { deps, invites } = inviteWorld();
    const spy = spyStore(() => Promise.reject(new Error(`row for ${HOST}: receipt-123`)));
    const made = await create({ ...deps, entitlements: spy.store });
    expect(made).toEqual(refused("storageFailed"));
    expect(JSON.stringify(made)).not.toContain("receipt-123");
    expect(JSON.stringify(made)).not.toContain(HOST);
    expect(await invites.find("CODE0001")).toBeNull();
  });

  for (const [name, rows] of [
    ["an unknown platform", [{ platform: "xbox", source: "receipt-456" }]],
    ["an empty source", [{ platform: "web", source: "" }]],
    ["a matching row beside a bad one", [{ platform: "web", source: "store" }, { platform: "web" }]],
    ["not a list", { platform: "web", source: "receipt-456" }],
  ] as [string, unknown][]) {
    it(`a store returning a bad row (${name}) gives storageFailed with no row data, and stores nothing`, async () => {
      const { deps, invites } = inviteWorld();
      const spy = spyStore(() => Promise.resolve(rows as Entitlement[]));
      const made = await create({ ...deps, entitlements: spy.store });
      expect(made).toEqual(refused("storageFailed"));
      expect(JSON.stringify(made)).not.toContain("receipt-456");
      expect(JSON.stringify(made)).not.toContain("xbox");
      expect(await invites.find("CODE0001")).toBeNull();
    });
  }
});
