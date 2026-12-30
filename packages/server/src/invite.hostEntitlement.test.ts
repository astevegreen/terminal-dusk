// Joining a private game: both players' limits of online games are checked, each with a copy on any platform, since a
// join names none (docs/architecture.md, "The free and paid limits"). Previewing checks nobody's.
import type { Entitlement } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import type { EntitlementStore } from "./entitlementStore.ts";
import { createInvite, joinInvite, previewInvite } from "./invite.ts";
import type { InviteDeps } from "./invite.ts";
import { INVITE_LIFE_MS } from "./inviteStore.ts";
import type { SideMode } from "./inviteStore.ts";
import { fill } from "./test/fillGames.ts";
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

describe("joinInvite checks both players' limits of online games", () => {
  it("a free player previews without a lookup and joins their one game, with both players looked up", async () => {
    const { deps, entitlements, code } = await openInvite();
    expect(await entitlements.forPlayer(JOINER)).toEqual([]);
    const spy = spyStore(() => Promise.resolve([]));
    const spied = { ...deps, entitlements: spy.store };
    expect(await previewInvite(spied, code, LATER)).toEqual({
      ok: true,
      value: { sides: { mode: "host", hostSide: "lio" } },
    });
    expect(spy.asked).toEqual([]);
    expect(await join(spied, code)).toMatchObject({ ok: true, value: { matchId: "match-1", side: "sae" } });
    expect(spy.asked.toSorted()).toEqual([HOST, JOINER].toSorted());
  });

  it("a free player with a game, or an open invite of their own, is refused with freeGameLimit, and the invite stays open", async () => {
    const playing = await openInvite();
    fill(playing.matches, JOINER, 1);
    const inviting = await openInvite();
    const own = { host: JOINER, sides: { mode: "random" }, platform: "web", now: INVITE_NOW } as const;
    expect(await createInvite(inviting.deps, own)).toMatchObject({ ok: true });
    for (const { deps, invites, matches, code } of [playing, inviting]) {
      expect(await join(deps, code)).toEqual(refused("freeGameLimit"));
      expect(await invites.find(code)).toMatchObject({ accepted: null });
      expect(matches.stored("match-1")).toBeNull();
    }
  });

  it("a joiner with a copy on any platform joins their twentieth game and is refused the next with onlineGameLimit", async () => {
    for (const [running, answer] of [
      [19, { ok: true }],
      [20, refused("onlineGameLimit")],
    ] as const) {
      const { deps, entitlements, matches, code } = await openInvite();
      await entitlements.grant(JOINER, { platform: "ios", source: "test" });
      fill(matches, JOINER, running);
      expect(await join(deps, code)).toMatchObject(answer);
    }
  });

  it("a host with no copy left: an invite still works as their one free game, but not beside a running one", async () => {
    const free = await openInvite();
    await free.entitlements.revokeAll(HOST);
    expect(await join(free.deps, free.code)).toMatchObject({ ok: true });

    const { deps, entitlements, invites, matches, code } = await openInvite();
    fill(matches, HOST, 1);
    await entitlements.revokeAll(HOST);
    expect(await join(deps, code)).toEqual(await join(deps, "NOSUCHCD"));
    expect(await join(deps, code)).toEqual(refused("inviteNotFound"));
    expect(await matches.load("match-1")).toBeNull();
    expect(await invites.find(code)).toMatchObject({ accepted: null });
    // A copy on another platform than the invite was made on is enough.
    await entitlements.grant(HOST, { platform: "ios", source: "test" });
    expect(await join(deps, code)).toMatchObject({ ok: true });
  });

  const unreadable: [string, () => Promise<unknown>][] = [
    ["a throwing store", () => Promise.reject(new Error(`row for ${HOST}: receipt-123`))],
    ["an unknown platform", () => Promise.resolve([{ platform: "xbox", source: "receipt-123" }])],
    ["a good row beside a bad one", () => Promise.resolve([{ platform: "web", source: "receipt-123" }, {}])],
    ["not a list", () => Promise.resolve({ platform: "web", source: "receipt-123" })],
  ];
  for (const [name, answer] of unreadable) {
    it(`${name} gives storageFailed with no row data on join, and the invite stays unused`, async () => {
      const { deps, invites, code } = await openInvite();
      const broken = { ...deps, entitlements: spyStore(answer).store };
      const reply = await join(broken, code);
      expect(reply).toEqual(refused("storageFailed"));
      expect(JSON.stringify(reply)).not.toContain("receipt-123");
      expect(JSON.stringify(reply)).not.toContain("xbox");
      expect(JSON.stringify(reply)).not.toContain(HOST);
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

  it("a side the joiner must still pick, or may not pick, is refused before the limit", async () => {
    const chooses = await openInvite({ mode: "invitee" });
    const fixed = await openInvite();
    fill(chooses.matches, JOINER, 1);
    fill(fixed.matches, JOINER, 1);
    expect(await join(chooses.deps, chooses.code)).toEqual(refused("sideRequired"));
    expect(await join(chooses.deps, chooses.code, { side: "lio" })).toEqual(refused("freeGameLimit"));
    expect(await join(fixed.deps, fixed.code, { side: "lio" })).toEqual(refused("sideNotChoosable"));
  });
});
