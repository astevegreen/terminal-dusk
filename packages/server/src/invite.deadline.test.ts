// A private game keeps the deadline its host chose (#1161): createInvite stores it, joinInvite starts the match's
// clock from it, and the invite handler reads it from the create request. A game with no deadline has no clock.
import type { MatchDeadline } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { createInvite, deadlineOf, joinInvite } from "./invite.ts";
import { handleInvite } from "./inviteHandler.ts";
import { post } from "./test/handler.ts";
import { body, inviteHandlerWorld } from "./test/inviteHandler.ts";
import { HOST, INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";

const DAY = 86_400_000;
const CHOICES: MatchDeadline[] = [
  { rule: "lossOnTime", days: 1 },
  { rule: "graceThenLoss", days: 3 },
  { rule: "defaultAnswer", days: 7 },
];
const BAD: [string, unknown][] = [
  ["a rule that does not exist", { rule: "forfeit", days: 1 }],
  ["a length that is not 1, 3 or 7 days", { rule: "lossOnTime", days: 2 }],
  ["a length given as text", { rule: "lossOnTime", days: "1" }],
  ["no length", { rule: "lossOnTime" }],
  ["no rule", { days: 1 }],
  ["an extra field", { rule: "lossOnTime", days: 1, extra: true }],
  ["null", null],
  ["a list", ["lossOnTime", 1]],
  ["a bare string", "lossOnTime"],
];

describe("deadlineOf", () => {
  it.each(CHOICES)("copies the valid deadline %o", (choice) => {
    const copy = deadlineOf({ ...choice });
    expect(copy).toEqual(choice);
  });
  it.each(BAD)("gives null for %s", (_name, value) => {
    expect(deadlineOf(value)).toBeNull();
  });
});

describe("createInvite and joinInvite: the match runs on the host's deadline", () => {
  it.each(CHOICES)(
    "%o: the joined match has that rule and length, each waiting side due that long after the join",
    async (choice) => {
      const world = inviteWorld();
      const made = await createInvite(world.deps, {
        host: HOST,
        sides: { mode: "random" },
        platform: "web",
        now: INVITE_NOW,
        deadline: choice,
      });
      if (!made.ok) throw new Error(made.error.code);
      expect((await world.invites.find(made.value.code))!.deadline).toEqual(choice);

      const at = INVITE_NOW + 5;
      const joined = await joinInvite(world.deps, { code: made.value.code, player: JOINER, now: at });
      if (!joined.ok) throw new Error(joined.error.code);
      const { clock } = world.matches.stored(joined.value.matchId)!.record;
      expect(clock).toMatchObject({ rule: choice.rule, days: choice.days });
      const due = at + choice.days * DAY;
      // Both sides wait on their opening picks, so both clocks run from the join.
      expect(clock!.deadlines).toEqual({ lio: due, sae: due });
    },
  );

  it("an invite made without a deadline gives a match with no clock, as before", async () => {
    const world = inviteWorld();
    const made = await createInvite(world.deps, {
      host: HOST,
      sides: { mode: "random" },
      platform: "web",
      now: INVITE_NOW,
    });
    if (!made.ok) throw new Error(made.error.code);
    expect("deadline" in (await world.invites.find(made.value.code))!).toBe(false);
    const joined = await joinInvite(world.deps, { code: made.value.code, player: JOINER, now: INVITE_NOW + 1 });
    if (!joined.ok) throw new Error(joined.error.code);
    expect("clock" in world.matches.stored(joined.value.matchId)!.record).toBe(false);
  });

  it.each(BAD)("refuses %s as invalidInvite and stores nothing", async (_name, deadline) => {
    const world = inviteWorld();
    const made = await createInvite(world.deps, {
      host: HOST,
      sides: { mode: "random" },
      platform: "web",
      now: INVITE_NOW,
      deadline: deadline as MatchDeadline,
    });
    expect(made).toMatchObject({ ok: false, error: { code: "invalidInvite" } });
    expect(await world.invites.find("CODE0001")).toBeNull();
  });
});

describe("invite handler: the create request's deadline", () => {
  const create = (extra: Record<string, unknown>) => ({
    action: "create",
    sides: { mode: "invitee" },
    platform: "web",
    ...extra,
  });

  it.each(CHOICES)("%o is kept by the invite and starts the joined match's clock", async (choice) => {
    const w = inviteHandlerWorld();
    const made = await handleInvite(w.deps, post("token-host", create({ deadline: choice })));
    expect(made.status).toBe(200);
    const { code } = body(made) as { code: string };
    const joined = await handleInvite(w.deps, post("token-joiner", { action: "join", code, side: "lio" }));
    expect(joined.status).toBe(200);
    const { matchId } = body(joined) as { matchId: string };
    expect(w.world.matches.stored(matchId)!.record.clock).toMatchObject(choice);
  });

  it("a request with no deadline still makes an invite, and its match has no clock", async () => {
    const w = inviteHandlerWorld();
    const made = await handleInvite(w.deps, post("token-host", create({})));
    const { code } = body(made) as { code: string };
    const joined = await handleInvite(w.deps, post("token-joiner", { action: "join", code, side: "lio" }));
    const { matchId } = body(joined) as { matchId: string };
    expect(w.world.matches.stored(matchId)!.record.clock).toBeUndefined();
  });

  it.each(BAD)("a deadline that is %s is refused 422 invalidInvite and nothing is stored", async (_name, deadline) => {
    const w = inviteHandlerWorld();
    const reply = await handleInvite(w.deps, post("token-host", create({ deadline })));
    expect(reply.status).toBe(422);
    expect(body(reply)).toEqual({ ok: false, error: { code: "invalidInvite", message: expect.any(String) } });
    expect(await w.world.invites.find("CODE0001")).toBeNull();
  });
});
