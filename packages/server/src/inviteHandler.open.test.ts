// The invite handler's "list" and "cancel": a player sees and cancels only their own open invites, and a refusal says
// nothing about anyone else's. The store's own rules are in test/contracts/inviteStore.ts.
import { describe, expect, it } from "vitest";
import type { HttpReply } from "./http.ts";
import { handleInvite } from "./inviteHandler.ts";
import { INVITE_LIFE_MS, MAX_OPEN_INVITES } from "./inviteStore.ts";
import { post } from "./test/handler.ts";
import { body, inviteHandlerWorld } from "./test/inviteHandler.ts";
import type { InviteHandlerWorld } from "./test/inviteHandler.ts";
import { HOST, INVITE_NOW, JOINER } from "./test/invites.ts";

const DEADLINE = { rule: "graceThenLoss", days: 3 };

const send = (w: InviteHandlerWorld, token: string, sent: unknown): Promise<HttpReply> =>
  handleInvite(w.deps, post(token, sent));
async function create(w: InviteHandlerWorld, over: Record<string, unknown> = {}, token = "token-host") {
  const made = await send(w, token, { action: "create", sides: { mode: "random" }, platform: "web", ...over });
  expect(made.status).toBe(200);
  return (body(made) as { code: string }).code;
}
const codes = async (w: InviteHandlerWorld, token = "token-host"): Promise<string[]> => {
  const list = await send(w, token, { action: "list" });
  expect(list.status).toBe(200);
  return (body(list) as { invites: { code: string }[] }).invites.map((one) => one.code);
};
const refused = (reply: HttpReply, status: number, code: string): void => {
  expect(reply.status).toBe(status);
  expect(body(reply)).toEqual({ ok: false, error: { code, message: expect.any(String) } });
};

describe("invite handler: list", () => {
  it("gives each of the caller's open invites its code, sides, deadline and expiry, newest first, and no player id", async () => {
    const w = inviteHandlerWorld();
    const older = await create(w, { sides: { mode: "host", hostSide: "sae" }, deadline: DEADLINE });
    const newer = await create(w);
    const reply = await send(w, "token-host", { action: "list" });
    expect(body(reply)).toEqual({
      ok: true,
      invites: [
        { code: newer, sides: { mode: "random" }, deadline: null, expiresAt: INVITE_NOW + 2 + INVITE_LIFE_MS },
        {
          code: older,
          sides: { mode: "host", hostSide: "sae" },
          deadline: DEADLINE,
          expiresAt: INVITE_NOW + 1 + INVITE_LIFE_MS,
        },
      ],
    });
    expect(reply.body).not.toContain(HOST);
  });

  it("takes the player only from sign-in: a host named in the body changes nothing", async () => {
    const w = inviteHandlerWorld();
    await create(w);
    const reply = await send(w, "token-third", { action: "list", host: HOST, player: HOST });
    expect(body(reply)).toEqual({ ok: true, invites: [] });
  });

  it("leaves out a joined invite and an expired one", async () => {
    const w = inviteHandlerWorld();
    const joined = await create(w);
    const open = await create(w);
    await send(w, "token-joiner", { action: "join", code: joined });
    expect(await codes(w)).toEqual([open]);
    const late = { ...w, deps: { ...w.deps, now: () => INVITE_NOW + 2 + INVITE_LIFE_MS } };
    expect(await codes(late)).toEqual([]);
  });

  it("works for a player who owns nothing", async () => {
    expect(await codes(inviteHandlerWorld(), "token-joiner")).toEqual([]);
  });
});

describe("invite handler: cancel", () => {
  it("cancels the caller's own open invite: it leaves the list and can't be previewed or joined", async () => {
    const w = inviteHandlerWorld();
    const code = await create(w);
    const reply = await send(w, "token-host", { action: "cancel", code });
    expect(reply.status).toBe(200);
    expect(body(reply)).toEqual({ ok: true });
    expect(await codes(w)).toEqual([]);
    refused(await send(w, "token-joiner", { action: "preview", code }), 404, "inviteNotFound");
    refused(await send(w, "token-joiner", { action: "join", code }), 404, "inviteNotFound");
    expect(w.world.matches.stored("match-1")).toBeNull();
  });

  it("gives another player's code, an unknown one, an expired one and another player's joined one the very same answer", async () => {
    const w = inviteHandlerWorld();
    const [open, joined] = [await create(w), await create(w)];
    await send(w, "token-joiner", { action: "join", code: joined });
    const unknown = await send(w, "token-host", { action: "cancel", code: "NOSUCH22" });
    refused(unknown, 404, "inviteNotFound");
    expect(await send(w, "token-third", { action: "cancel", code: open })).toEqual(unknown);
    expect(await send(w, "token-third", { action: "cancel", code: open, host: HOST })).toEqual(unknown);
    expect(await send(w, "token-third", { action: "cancel", code: joined })).toEqual(unknown);
    expect(await send(w, "token-joiner", { action: "cancel", code: joined })).toEqual(unknown);
    const late = { ...w, deps: { ...w.deps, now: () => INVITE_NOW + 100 + INVITE_LIFE_MS } };
    expect(await send(late, "token-host", { action: "cancel", code: open })).toEqual(unknown);
    expect(await codes(w)).toEqual([open]);
  });

  it("after a friend joined, tells the host the game has started, and the match stands", async () => {
    const w = inviteHandlerWorld();
    const code = await create(w);
    await send(w, "token-joiner", { action: "join", code });
    refused(await send(w, "token-host", { action: "cancel", code }), 409, "inviteStarted");
    expect(Object.values(w.world.matches.stored("match-1")!.record.players).sort()).toEqual([HOST, JOINER].sort());
  });

  it("a cancel between a join's look and its accept wins: the joiner is refused and no match is made", async () => {
    const w = inviteHandlerWorld();
    const code = await create(w);
    const { invites } = w.deps;
    const deps = {
      ...w.deps,
      invites: {
        ...invites,
        async accept(...args: Parameters<typeof invites.accept>) {
          expect((await send(w, "token-host", { action: "cancel", code })).status).toBe(200);
          return invites.accept(...args);
        },
      },
    };
    refused(await handleInvite(deps, post("token-joiner", { action: "join", code })), 404, "inviteNotFound");
    expect(w.world.matches.stored("match-1")).toBeNull();
  });

  it("frees the invite's place under the 5", async () => {
    const w = inviteHandlerWorld();
    const made: string[] = [];
    for (let i = 0; i < MAX_OPEN_INVITES; i++) made.push(await create(w));
    const sixth = { action: "create", sides: { mode: "random" }, platform: "web" };
    refused(await send(w, "token-host", sixth), 409, "inviteLimit");
    await send(w, "token-host", { action: "cancel", code: made[0] });
    expect((await send(w, "token-host", sixth)).status).toBe(200);
    refused(await send(w, "token-host", sixth), 409, "inviteLimit");
  });
});

describe("invite handler: list and cancel refusals", () => {
  it.each([{ action: "list" }, { action: "cancel", code: "CODE0001" }])(
    "401 for a signed-out %o, and the store is never called",
    async (sent) => {
      const w = inviteHandlerWorld();
      refused(await send(w, "token-unknown", sent), 401, "notSignedIn");
      expect(w.storeCalls()).toBe(0);
    },
  );

  it.each([{ action: "cancel" }, { action: "cancel", code: "" }, { action: "cancel", code: 5 }])(
    "400 for a cancel without a code: %o",
    async (sent) => {
      refused(await send(inviteHandlerWorld(), "token-host", sent), 400, "illegalAnswer");
    },
  );

  it("500 storageFailed when the store fails, with none of its text", async () => {
    const w = inviteHandlerWorld();
    const fail = () => Promise.reject(new Error("secret detail"));
    const deps = { ...w.deps, invites: { ...w.deps.invites, openOf: fail, cancel: fail } };
    for (const sent of [{ action: "list" }, { action: "cancel", code: "CODE0001" }]) {
      const reply = await handleInvite(deps, post("token-host", sent));
      refused(reply, 500, "storageFailed");
      expect(reply.body).not.toContain("secret detail");
    }
  });
});
