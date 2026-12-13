// Invite limits (#1189): an invite expires 7 days after it is made, and a player has at most 5 open invites.
import { describe, expect, it } from "vitest";
import { createInvite, joinInvite, previewInvite } from "./invite.ts";
import { INVITE_LIFE_MS, MAX_OPEN_INVITES } from "./inviteStore.ts";
import { handleInvite } from "./inviteHandler.ts";
import { post } from "./test/handler.ts";
import { body, inviteHandlerWorld } from "./test/inviteHandler.ts";
import { HOST, INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";

const make = (world: ReturnType<typeof inviteWorld>, now = INVITE_NOW) =>
  createInvite(world.deps, { host: HOST, sides: { mode: "random" }, platform: "web", now });

describe("an invite lasts 7 days", () => {
  it("is 7 days and 5 open invites", () => {
    expect(INVITE_LIFE_MS).toBe(7 * 86_400_000);
    expect(MAX_OPEN_INVITES).toBe(5);
  });

  it("can still be previewed and joined on its last millisecond", async () => {
    const world = inviteWorld();
    const made = await make(world);
    if (!made.ok) throw new Error(made.error.code);
    const last = INVITE_NOW + INVITE_LIFE_MS - 1;
    expect((await previewInvite(world.deps, made.value.code, last)).ok).toBe(true);
    expect((await joinInvite(world.deps, { code: made.value.code, player: JOINER, now: last })).ok).toBe(true);
  });

  it("is refused as expired when previewed or joined after that, and no match is made", async () => {
    const world = inviteWorld();
    const made = await make(world);
    if (!made.ok) throw new Error(made.error.code);
    const late = INVITE_NOW + INVITE_LIFE_MS;
    const previewed = await previewInvite(world.deps, made.value.code, late);
    expect(previewed).toMatchObject({ ok: false, error: { code: "inviteExpired" } });
    const joined = await joinInvite(world.deps, { code: made.value.code, player: JOINER, now: late });
    expect(joined).toMatchObject({ ok: false, error: { code: "inviteExpired" } });
    expect((await world.invites.find(made.value.code))!.accepted).toBeNull();
  });
});

describe("a player has at most 5 open invites", () => {
  it("refuses the sixth with inviteLimit and stores nothing", async () => {
    const world = inviteWorld();
    for (let i = 0; i < MAX_OPEN_INVITES; i++) expect((await make(world)).ok).toBe(true);
    const sixth = await make(world);
    expect(sixth).toMatchObject({ ok: false, error: { code: "inviteLimit" } });
    expect(await world.invites.find("CODE0006")).toBeNull();
  });

  it("counts only unjoined invites: joining one frees a place", async () => {
    const world = inviteWorld();
    const codes: string[] = [];
    for (let i = 0; i < MAX_OPEN_INVITES; i++) {
      const made = await make(world);
      if (!made.ok) throw new Error(made.error.code);
      codes.push(made.value.code);
    }
    await joinInvite(world.deps, { code: codes[0]!, player: JOINER, now: INVITE_NOW + 1 });
    expect((await make(world, INVITE_NOW + 2)).ok).toBe(true);
  });

  it("counts only unexpired invites: an old one frees a place", async () => {
    const world = inviteWorld();
    for (let i = 0; i < MAX_OPEN_INVITES; i++) await make(world);
    expect((await make(world, INVITE_NOW + INVITE_LIFE_MS)).ok).toBe(true);
  });

  it("counts each host's invites on their own", async () => {
    const world = inviteWorld();
    await world.entitlements.grant("host-two", { platform: "web", source: "test" });
    for (let i = 0; i < MAX_OPEN_INVITES; i++) await make(world);
    const other = await createInvite(world.deps, {
      host: "host-two",
      sides: { mode: "random" },
      platform: "web",
      now: INVITE_NOW,
    });
    expect(other.ok).toBe(true);
  });
});

describe("the invite handler answers the two refusals plainly", () => {
  it("answers 409 inviteLimit for a sixth invite", async () => {
    const world = inviteHandlerWorld();
    const create = () =>
      handleInvite(world.deps, post("token-host", { action: "create", sides: { mode: "random" }, platform: "web" }));
    for (let i = 0; i < MAX_OPEN_INVITES; i++) expect((await create()).status).toBe(200);
    const sixth = await create();
    expect(sixth.status).toBe(409);
    expect(body(sixth)).toMatchObject({ ok: false, error: { code: "inviteLimit" } });
  });

  it("answers 410 inviteExpired for a code used after 7 days", async () => {
    const world = inviteHandlerWorld();
    const made = await handleInvite(
      world.deps,
      post("token-host", { action: "create", sides: { mode: "random" }, platform: "web" }),
    );
    const { code } = body(made) as { code: string };
    const late = { ...world.deps, now: () => INVITE_NOW + INVITE_LIFE_MS + 10 };
    for (const action of ["preview", "join"]) {
      const reply = await handleInvite(late, post("token-joiner", { action, code }));
      expect(reply.status).toBe(410);
      expect(body(reply)).toMatchObject({ ok: false, error: { code: "inviteExpired" } });
    }
  });
});
