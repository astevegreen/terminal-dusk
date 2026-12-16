// A private-game invite can be previewed and joined while its host owns the full game on any platform; the joiner
// needs no copy and is never looked up (docs/architecture.md, Decision 5).
import type { Entitlement } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import type { EntitlementStore } from "./entitlementStore.ts";
import { createInvite, joinInvite, previewInvite } from "./invite.ts";
import type { InviteDeps } from "./invite.ts";
import { INVITE_LIFE_MS } from "./inviteStore.ts";
import type { SideMode } from "./inviteStore.ts";
import { HOST, INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";

const LATER = INVITE_NOW + 1;
const refused = (code: string) => ({ ok: false, error: expect.objectContaining({ code }) });

/** An entitlement store that records each player it is asked about and answers with `answer`. */
function spyStore(answer: () => Promise<unknown>): { store: EntitlementStore; asked: string[] } {
  const asked: string[] = [];
  const forPlayer = (player: string) => {
    asked.push(player);
    return answer() as Promise<Entitlement[]>;
  };
  return { store: { forPlayer }, asked };
}

/** A fresh world with one open invite from HOST. */
async function openInvite(sides: SideMode = { mode: "host", hostSide: "lio" }) {
  const world = inviteWorld();
  const made = await createInvite(world.deps, { host: HOST, sides, platform: "web", now: INVITE_NOW });
  if (!made.ok) throw new Error(made.error.code);
  return { ...world, code: made.value.code };
}
const join = (deps: InviteDeps, code: string, fields: { player?: string; side?: "lio" | "sae"; now?: number } = {}) =>
  joinInvite(deps, { code, player: JOINER, now: LATER, ...fields });

describe("previewInvite and joinInvite check the host's full game, never the joiner's", () => {
  it("a joiner with no entitlement previews and joins, and only the host is looked up", async () => {
    const { deps, entitlements, code } = await openInvite();
    expect(await entitlements.forPlayer(JOINER)).toEqual([]);
    const spy = spyStore(() => entitlements.forPlayer(HOST));
    const spied = { ...deps, entitlements: spy.store };
    expect(await previewInvite(spied, code, LATER)).toEqual({
      ok: true,
      value: { sides: { mode: "host", hostSide: "lio" } },
    });
    expect(await join(spied, code)).toMatchObject({ ok: true, value: { matchId: "match-1", side: "sae" } });
    expect(spy.asked).toEqual([HOST, HOST]);
  });

  it("a host with no copy left: preview and join give inviteNotFound, as for an unknown code, and nothing is stored", async () => {
    const { deps, entitlements, invites, matches, code } = await openInvite();
    await entitlements.revokeAll(HOST);
    const unknown = await join(deps, "NOSUCHCD");
    expect(unknown).toEqual(refused("inviteNotFound"));
    expect(await previewInvite(deps, code, LATER)).toEqual(unknown);
    expect(await join(deps, code)).toEqual(unknown);
    expect(await matches.load("match-1")).toBeNull();
    expect(await invites.find(code)).toMatchObject({ accepted: null });
  });

  it("the same invite works again once the host owns a copy again", async () => {
    const { deps, entitlements, code } = await openInvite();
    await entitlements.revokeAll(HOST);
    expect(await join(deps, code)).toEqual(refused("inviteNotFound"));
    await entitlements.grant(HOST, { platform: "web", source: "test" });
    expect(await join(deps, code)).toMatchObject({ ok: true, value: { matchId: "match-1" } });
  });

  it("a host whose only copy is on another platform than the invite was made on is enough", async () => {
    const { deps, entitlements, code } = await openInvite();
    await entitlements.revokeAll(HOST);
    await entitlements.grant(HOST, { platform: "ios", source: "test" });
    expect(await previewInvite(deps, code, LATER)).toMatchObject({ ok: true });
    expect(await join(deps, code)).toMatchObject({ ok: true });
  });

  const unreadable: [string, () => Promise<unknown>][] = [
    ["a throwing store", () => Promise.reject(new Error(`row for ${HOST}: receipt-123`))],
    ["an unknown platform", () => Promise.resolve([{ platform: "xbox", source: "receipt-123" }])],
    ["a good row beside a bad one", () => Promise.resolve([{ platform: "web", source: "receipt-123" }, {}])],
    ["not a list", () => Promise.resolve({ platform: "web", source: "receipt-123" })],
  ];
  for (const [name, answer] of unreadable) {
    it(`${name} gives storageFailed with no row data on preview and join, and the invite stays unused`, async () => {
      const { deps, invites, code } = await openInvite();
      const broken = { ...deps, entitlements: spyStore(answer).store };
      for (const reply of [await previewInvite(broken, code, LATER), await join(broken, code)]) {
        expect(reply).toEqual(refused("storageFailed"));
        expect(JSON.stringify(reply)).not.toContain("receipt-123");
        expect(JSON.stringify(reply)).not.toContain("xbox");
        expect(JSON.stringify(reply)).not.toContain(HOST);
      }
      expect(await invites.find(code)).toMatchObject({ accepted: null });
    });
  }

  it("unknown, used and expired codes and the host's own invite are refused before any lookup", async () => {
    const { deps, code } = await openInvite();
    const spy = spyStore(() => Promise.resolve([]));
    const spied = { ...deps, entitlements: spy.store };
    const tooLate = INVITE_NOW + INVITE_LIFE_MS;
    expect(await previewInvite(spied, "NOSUCHCD", LATER)).toEqual(refused("inviteNotFound"));
    expect(await join(spied, "NOSUCHCD")).toEqual(refused("inviteNotFound"));
    expect(await previewInvite(spied, code, tooLate)).toEqual(refused("inviteExpired"));
    expect(await join(spied, code, { now: tooLate })).toEqual(refused("inviteExpired"));
    expect(await join(spied, code, { player: HOST })).toEqual(refused("ownInvite"));
    expect(await join(deps, code)).toMatchObject({ ok: true });
    expect(await previewInvite(spied, code, LATER)).toEqual(refused("inviteNotFound"));
    expect(await join(spied, code)).toEqual(refused("inviteNotFound"));
    expect(spy.asked).toEqual([]);
  });

  it("the host's copy is checked before the joiner's side", async () => {
    const chooses = await openInvite({ mode: "invitee" });
    const fixed = await openInvite();
    expect(await join(chooses.deps, chooses.code)).toEqual(refused("sideRequired"));
    expect(await join(fixed.deps, fixed.code, { side: "lio" })).toEqual(refused("sideNotChoosable"));
    await chooses.entitlements.revokeAll(HOST);
    await fixed.entitlements.revokeAll(HOST);
    expect(await join(chooses.deps, chooses.code)).toEqual(refused("inviteNotFound"));
    expect(await join(fixed.deps, fixed.code, { side: "lio" })).toEqual(refused("inviteNotFound"));
  });
});
