// The limit of online games through the invite handler: "create" must name the platform the app is on (a string), a
// player at their limit gets 409 freeGameLimit or onlineGameLimit, and a join looks up both players.
import type { Entitlement } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import type { EntitlementStore } from "./entitlementStore.ts";
import type { HttpReply } from "./http.ts";
import { handleInvite } from "./inviteHandler.ts";
import { post } from "./test/handler.ts";
import { body, inviteHandlerWorld } from "./test/inviteHandler.ts";
import { fill } from "./test/fillGames.ts";
import { HOST, JOINER } from "./test/invites.ts";

function expectRefused(reply: HttpReply, status: number, code: string): void {
  expect(reply.status).toBe(status);
  expect(body(reply)).toEqual({ ok: false, error: { code, message: expect.any(String) } });
}

/** An entitlement store that counts its calls and answers with `answer`. */
function spyStore(answer: () => Promise<Entitlement[]>): {
  store: EntitlementStore;
  calls: () => number;
  asked: string[];
} {
  let calls = 0;
  const asked: string[] = [];
  return {
    store: {
      forPlayer(player) {
        calls++;
        asked.push(player);
        return answer();
      },
    },
    calls: () => calls,
    asked,
  };
}

describe("invite handler: a free player has one online game at a time", () => {
  it("a free player's first create works and the second gets 409 freeGameLimit, storing no invite", async () => {
    const w = inviteHandlerWorld();
    const send = () =>
      handleInvite(w.deps, post("token-joiner", { action: "create", sides: { mode: "random" }, platform: "web" }));
    expect(body(await send())).toEqual({ ok: true, code: "CODE0001" });
    expectRefused(await send(), 409, "freeGameLimit");
    expect(await w.world.invites.find("CODE0002")).toBeNull();
  });

  it("an entitlement counts only on its own platform; an owner with 20 games gets 409 onlineGameLimit", async () => {
    const w = inviteHandlerWorld();
    await w.world.entitlements.grant(JOINER, { platform: "android", source: "test" });
    fill(w.world.matches, JOINER, 1);
    const send = (platform: string) =>
      handleInvite(w.deps, post("token-joiner", { action: "create", sides: { mode: "invitee" }, platform }));
    expectRefused(await send("steam"), 409, "freeGameLimit");
    expect((await send("android")).status).toBe(200);
    fill(w.world.matches, JOINER, 20);
    expectRefused(await send("android"), 409, "onlineGameLimit");
  });

  const notStrings: [string, Record<string, unknown>][] = [
    ["no platform", {}],
    ["a number", { platform: 1 }],
    ["null", { platform: null }],
    ["a list", { platform: ["web"] }],
    ["an object", { platform: { name: "web" } }],
  ];
  for (const [name, extra] of notStrings) {
    it(`create with ${name} as the platform gets 400 illegalAnswer, before any lookup`, async () => {
      const w = inviteHandlerWorld();
      const spy = spyStore(() => Promise.resolve([]));
      const deps = { ...w.deps, entitlements: spy.store };
      const reply = await handleInvite(
        deps,
        post("token-host", { action: "create", sides: { mode: "random" }, ...extra }),
      );
      expectRefused(reply, 400, "illegalAnswer");
      expect(spy.calls()).toBe(0);
      expect(w.storeCalls()).toBe(0);
    });
  }

  it("create with an unknown platform string gets 422 invalidInvite naming the four platforms, before any lookup", async () => {
    const w = inviteHandlerWorld();
    const spy = spyStore(() => Promise.resolve([]));
    const deps = { ...w.deps, entitlements: spy.store };
    const reply = await handleInvite(
      deps,
      post("token-host", { action: "create", sides: { mode: "random" }, platform: "xbox" }),
    );
    expectRefused(reply, 422, "invalidInvite");
    for (const known of ["web", "steam", "ios", "android"]) expect(reply.body).toContain(known);
    expect(spy.calls()).toBe(0);
    expect(w.storeCalls()).toBe(0);
  });

  it("a throwing store or a store returning a bad row gives 500 storageFailed with no row data", async () => {
    for (const answer of [
      () => Promise.reject(new Error(`receipt-789 for ${HOST}`)),
      () => Promise.resolve([{ platform: "xbox", source: "receipt-789" }] as unknown as Entitlement[]),
    ]) {
      const w = inviteHandlerWorld();
      const deps = { ...w.deps, entitlements: spyStore(answer).store };
      const reply = await handleInvite(
        deps,
        post("token-host", { action: "create", sides: { mode: "random" }, platform: "web" }),
      );
      expectRefused(reply, 500, "storageFailed");
      expect(reply.body).not.toContain("receipt-789");
      expect(reply.body).not.toContain("xbox");
      expect(reply.body).not.toContain(HOST);
      expect(w.storeCalls()).toBe(0);
    }
  });
});

describe("invite handler: join checks both players' limits", () => {
  const invite = async (w: ReturnType<typeof inviteHandlerWorld>): Promise<string> => {
    const create = { action: "create", sides: { mode: "invitee" }, platform: "web" };
    return (body(await handleInvite(w.deps, post("token-host", create))) as { code: string }).code;
  };

  it("a free joiner previews with no lookup and joins; their next join gets 409 freeGameLimit", async () => {
    const w = inviteHandlerWorld();
    const [code, next] = [await invite(w), await invite(w)];
    const spy = spyStore(() => Promise.resolve([{ platform: "xbox", source: "x" }] as unknown as Entitlement[]));
    const preview = await handleInvite(
      { ...w.deps, entitlements: spy.store },
      post("token-joiner", { action: "preview", code }),
    );
    expect(body(preview)).toEqual({ ok: true, sides: { mode: "invitee" } });
    expect(spy.asked).toEqual([]);
    const join = await handleInvite(w.deps, post("token-joiner", { action: "join", code, side: "lio" }));
    expect(join.status).toBe(200);
    expect(body(join)).toEqual({ ok: true, matchId: "match-1", side: "lio" });
    const again = await handleInvite(w.deps, post("token-joiner", { action: "join", code: next, side: "lio" }));
    expectRefused(again, 409, "freeGameLimit");
  });

  it("a host with no copy left and a game running: join gets 404 inviteNotFound", async () => {
    const w = inviteHandlerWorld();
    const code = await invite(w);
    fill(w.world.matches, HOST, 1);
    await w.world.entitlements.revokeAll(HOST);
    const join = await handleInvite(w.deps, post("token-joiner", { action: "join", code, side: "lio" }));
    expectRefused(join, 404, "inviteNotFound");
  });
});
