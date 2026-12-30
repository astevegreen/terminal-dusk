// The InviteStore contract: what both MemoryInviteStore and SupabaseInviteStore must do, checked only through
// the ports, so one suite runs against the fake (stores.contract.test.ts) and the real tables
// (stores.contract.stack.test.ts).
import type { MatchConfig, PlayerId } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import { INVITE_LIFE_MS, MAX_OPEN_INVITES } from "../../inviteStore.ts";
import type { Invite, InviteStore, OnlineLimits } from "../../inviteStore.ts";
import type { MatchStore, MatchWrite } from "../../store.ts";
import { inviteLimitsContract } from "./inviteLimits.ts";

/** What one contract test works with; `setup` gives a fresh one at the start of each test. */
export type InviteStoreHarness = {
  store: InviteStore;
  /** Where `accept` stores the match, read through its `load`. */
  matches: MatchStore;
  host: PlayerId;
  joiner: PlayerId;
  third: PlayerId;
  /** A player id no earlier test has used as a host, so the 5-open-invites limit starts at none. */
  freshHost(): PlayerId;
  /** A fresh, unused invite code. */
  code(): string;
  /** A new game at seq 0 between `players`, with a fresh id, not stored. */
  write(players: MatchConfig["players"]): MatchWrite;
};

/** Limits of online games that no contract test reaches, for the tests about something else. */
const ROOM = 1000;
const ROOMY: OnlineLimits = { joiner: ROOM, host: ROOM };

/** Registers the InviteStore contract tests; call it inside a `describe`. */
export function inviteStoreContract(setup: () => InviteStoreHarness, timeout?: number): void {
  const invite = (h: InviteStoreHarness, code = h.code()): Invite => ({
    code,
    host: h.host,
    sides: { mode: "host", hostSide: "sae" },
    createdAt: 1_700_000_000_123,
  });
  const gameFor = (h: InviteStoreHarness, joiner = h.joiner) => h.write({ lio: joiner, sae: h.host });

  it(
    "save stores a new invite unused, find gives it back, and find gives null for an unknown code",
    async () => {
      const h = setup();
      const made = invite(h);
      expect(await h.store.save(made, ROOM)).toBe("saved");
      expect(await h.store.find(made.code)).toEqual({ ...made, accepted: null });
      expect(await h.store.find(h.code())).toBeNull();
    },
    timeout,
  );

  it(
    "save never overwrites a code, used or not: it reports a clash and the first invite stays",
    async () => {
      const h = setup();
      const made = invite(h);
      await h.store.save(made, ROOM);
      const other = { ...made, host: h.third, sides: { mode: "random" as const } };
      expect(await h.store.save(other, ROOM)).toBe("clash");
      expect(await h.store.accept(made.code, h.joiner, gameFor(h), ROOMY)).toBe("accepted");
      expect(await h.store.save(other, ROOM)).toBe("clash");
      expect((await h.store.find(made.code))!.host).toBe(h.host);
    },
    timeout,
  );

  it(
    "accept marks the invite used by the joiner with the match id, and the match loads",
    async () => {
      const h = setup();
      const made = invite(h);
      await h.store.save(made, ROOM);
      const game = gameFor(h);
      const matchId = game.record.matchId;
      expect(await h.store.accept(made.code, h.joiner, game, ROOMY)).toBe("accepted");
      expect(await h.store.find(made.code)).toEqual({ ...made, accepted: { joiner: h.joiner, matchId } });
      expect(await h.matches.load(matchId)).toEqual({ record: game.record, secret: game.secret });
    },
    timeout,
  );

  it(
    "accept on a used or unknown invite reports it unavailable and stores no match",
    async () => {
      const h = setup();
      const made = invite(h);
      await h.store.save(made, ROOM);
      const first = gameFor(h);
      await h.store.accept(made.code, h.joiner, first, ROOMY);
      const late = gameFor(h, h.third);
      const unknown = gameFor(h, h.third);
      expect(await h.store.accept(made.code, h.third, late, ROOMY)).toBe("unavailable");
      expect(await h.store.accept(h.code(), h.third, unknown, ROOMY)).toBe("unavailable");
      expect(await h.matches.load(late.record.matchId)).toBeNull();
      expect(await h.matches.load(unknown.record.matchId)).toBeNull();
      expect((await h.store.find(made.code))!.accepted).toEqual({ joiner: h.joiner, matchId: first.record.matchId });
    },
    timeout,
  );

  it(
    "save refuses a host's sixth open invite as full, and stores nothing; used and expired invites do not count (#1189)",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const mine = (): Invite => ({ ...invite(h), host });
      const made = [0, 1, 2, 3, 4].map(mine);
      expect(await Promise.all(made.map((one) => h.store.save(one, ROOM)))).toEqual(made.map(() => "saved"));
      const sixth = mine();
      expect(await h.store.save(sixth, ROOM)).toBe("full");
      // Full comes before a clash, so a host with no place left is told so whatever the code.
      expect(await h.store.save({ ...sixth, code: made[0]!.code }, ROOM)).toBe("full");
      expect(await h.store.find(sixth.code)).toBeNull();
      // Another host has their own five.
      expect(await h.store.save({ ...invite(h), host: h.third }, ROOM)).toBe("saved");
      // Joining one frees a place.
      expect(await h.store.accept(made[0]!.code, h.joiner, h.write({ lio: h.joiner, sae: host }), ROOMY)).toBe(
        "accepted",
      );
      expect(await h.store.save(sixth, ROOM)).toBe("saved");
      // Seven days later, the other four have expired.
      const later = { ...mine(), createdAt: made[1]!.createdAt + INVITE_LIFE_MS };
      expect(await h.store.save(later, ROOM)).toBe("saved");
    },
    timeout,
  );

  it(
    "openOf gives only the host's own invites that are unjoined and under 7 days old, newest first",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const at = 1_700_000_000_000;
      const mine = (createdAt: number): Invite => ({ ...invite(h), host, createdAt });
      const [expired, older, joined, newer] = [at - INVITE_LIFE_MS, at - INVITE_LIFE_MS + 1, at - 2, at - 1].map(mine);
      const deadline = { rule: "graceThenLoss", days: 3 } as const;
      for (const one of [expired!, older!, joined!, { ...newer!, deadline }]) await h.store.save(one, ROOM);
      await h.store.save({ ...invite(h), host: h.freshHost(), createdAt: at }, ROOM);
      await h.store.accept(joined!.code, h.joiner, h.write({ lio: h.joiner, sae: host }), ROOMY);
      expect(await h.store.openOf(host, at)).toEqual([
        { ...newer, deadline, accepted: null },
        { ...older, accepted: null },
      ]);
      expect(await h.store.openOf(h.freshHost(), at)).toEqual([]);
    },
    timeout,
  );

  it(
    "cancel removes only the host's own open invite; another player's, an unknown and an expired one all stay unavailable",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const made = { ...invite(h), host };
      await h.store.save(made, ROOM);
      expect(await h.store.cancel(made.code, h.third, made.createdAt)).toBe("unavailable");
      expect(await h.store.cancel(h.code(), host, made.createdAt)).toBe("unavailable");
      expect(await h.store.cancel(made.code, host, made.createdAt + INVITE_LIFE_MS)).toBe("unavailable");
      expect(await h.store.find(made.code)).toEqual({ ...made, accepted: null });
      expect(await h.store.cancel(made.code, host, made.createdAt + INVITE_LIFE_MS - 1)).toBe("cancelled");
      expect(await h.store.find(made.code)).toBeNull();
      expect(await h.store.cancel(made.code, host, made.createdAt)).toBe("unavailable");
      const late = h.write({ lio: h.joiner, sae: host });
      expect(await h.store.accept(made.code, h.joiner, late, ROOMY)).toBe("unavailable");
      expect(await h.matches.load(late.record.matchId)).toBeNull();
    },
    timeout,
  );

  it(
    "cancel of a joined invite says started to its host, unavailable to anyone else, and the match stands",
    async () => {
      const h = setup();
      const made = invite(h);
      await h.store.save(made, ROOM);
      const game = gameFor(h);
      await h.store.accept(made.code, h.joiner, game, ROOMY);
      expect(await h.store.cancel(made.code, h.host, made.createdAt)).toBe("started");
      expect(await h.store.cancel(made.code, h.third, made.createdAt)).toBe("unavailable");
      expect(await h.store.cancel(made.code, h.joiner, made.createdAt)).toBe("unavailable");
      expect((await h.store.find(made.code))!.accepted).toEqual({ joiner: h.joiner, matchId: game.record.matchId });
      expect(await h.matches.load(game.record.matchId)).not.toBeNull();
    },
    timeout,
  );

  it(
    "a cancel and a join at once have exactly one winner",
    async () => {
      const h = setup();
      const host = h.freshHost();
      for (let round = 0; round < 6; round++) {
        const made = { ...invite(h), host };
        await h.store.save(made, ROOM);
        const game = h.write({ lio: h.joiner, sae: host });
        const join = () => h.store.accept(made.code, h.joiner, game, ROOMY);
        const cancel = () => h.store.cancel(made.code, host, made.createdAt);
        // Each goes first in half the rounds.
        const [joined, cancelled] =
          round % 2 === 0
            ? await Promise.all([join(), cancel()])
            : (await Promise.all([cancel(), join()])).toReversed();
        const stored = await h.matches.load(game.record.matchId);
        if (joined === "accepted") {
          expect(cancelled).toBe("started");
          expect(stored).not.toBeNull();
        } else {
          expect([joined, cancelled]).toEqual(["unavailable", "cancelled"]);
          expect(stored).toBeNull();
        }
      }
    },
    timeout,
  );

  it(
    "cancelling one of five open invites frees its place, and only one",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const mine = (): Invite => ({ ...invite(h), host });
      const made = [0, 1, 2, 3, 4].map(mine);
      for (const one of made) await h.store.save(one, ROOM);
      expect(await h.store.save(mine(), ROOM)).toBe("full");
      expect(await h.store.cancel(made[2]!.code, host, made[2]!.createdAt)).toBe("cancelled");
      expect(await h.store.save(mine(), ROOM)).toBe("saved");
      expect(await h.store.save(mine(), ROOM)).toBe("full");
    },
    timeout,
  );

  it(
    "save lets only five of a host's invites made at once be stored (#1189)",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const results = await Promise.all(Array.from({ length: 8 }, () => h.store.save({ ...invite(h), host }, ROOM)));
      expect(results.filter((r) => r === "saved")).toHaveLength(MAX_OPEN_INVITES);
      expect(results.filter((r) => r === "full")).toHaveLength(8 - MAX_OPEN_INVITES);
    },
    timeout,
  );

  inviteLimitsContract(setup, timeout);
}
