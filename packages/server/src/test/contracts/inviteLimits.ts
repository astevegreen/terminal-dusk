// The InviteStore contract's part about the limit of online games: what counts, and that racing calls never take more
// places than a player has. inviteStoreContract runs it, against the fake and the real tables alike.
import type { PlayerId } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import { INVITE_LIFE_MS } from "../../inviteStore.ts";
import type { Invite, OnlineLimits } from "../../inviteStore.ts";
import type { InviteStoreHarness } from "./inviteStore.ts";

const ROOM = 1000;
const ROOMY: OnlineLimits = { joiner: ROOM, host: ROOM };

/** Registers the tests; call it inside a `describe`. */
export function inviteLimitsContract(setup: () => InviteStoreHarness, timeout?: number): void {
  const invite = (h: InviteStoreHarness): Invite => ({
    code: h.code(),
    host: h.host,
    sides: { mode: "host", hostSide: "sae" },
    createdAt: 1_700_000_000_123,
  });

  it(
    "save counts the host's running matches and open invites, and stores nothing once they reach the limit",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const mine = (): Invite => ({ ...invite(h), host });
      const [first, second] = [mine(), mine()];
      expect(await h.store.save(first, 0)).toBe("limit");
      expect(await h.store.find(first.code)).toBeNull();
      expect(await h.store.save(first, 1)).toBe("saved");
      expect(await h.store.save(second, 1)).toBe("limit");
      // Joined, the invite is a running match: still one place.
      expect(await h.store.accept(first.code, h.joiner, h.write({ lio: h.joiner, sae: host }), ROOMY)).toBe("accepted");
      expect(await h.store.save(second, 1)).toBe("limit");
      expect(await h.store.find(second.code)).toBeNull();
      expect(await h.store.save(second, 2)).toBe("saved");
      expect(await h.store.save(mine(), 2)).toBe("limit");
      // Seven days later the open invite has expired and holds no place; the match still does.
      const later = { ...mine(), createdAt: second.createdAt + INVITE_LIFE_MS };
      expect(await h.store.save({ ...later, createdAt: later.createdAt - 1 }, 2)).toBe("limit");
      expect(await h.store.save(later, 2)).toBe("saved");
    },
    timeout,
  );

  it(
    "accept refuses a joiner at their limit, counting matches and open invites, and the invite stays open",
    async () => {
      const h = setup();
      const [host, joiner] = [h.freshHost(), h.freshHost()];
      const made = [0, 1].map((): Invite => ({ ...invite(h), host }));
      for (const one of made) await h.store.save(one, ROOM);
      const own = { ...invite(h), host: joiner };
      await h.store.save(own, ROOM);
      const join = (code: string, limit: number) => {
        const game = h.write({ lio: joiner, sae: host });
        const answer = h.store.accept(code, joiner, game, { joiner: limit, host: ROOM });
        return answer.then(async (result) => [result, (await h.matches.load(game.record.matchId)) !== null]);
      };
      expect(await join(made[0]!.code, 1)).toEqual(["limit", false]);
      expect((await h.store.find(made[0]!.code))!.accepted).toBeNull();
      expect(await h.store.cancel(own.code, joiner, own.createdAt)).toBe("cancelled");
      expect(await join(made[0]!.code, 1)).toEqual(["accepted", true]);
      expect(await join(made[1]!.code, 1)).toEqual(["limit", false]);
      expect(await join(made[1]!.code, 2)).toEqual(["accepted", true]);
    },
    timeout,
  );

  it(
    "accept reads as unavailable when the host's running matches reach their limit; their open invites don't count",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const made = [0, 1, 2].map((): Invite => ({ ...invite(h), host }));
      for (const one of made) await h.store.save(one, ROOM);
      const join = (code: string, joiner: PlayerId, limit: number) =>
        h.store.accept(code, joiner, h.write({ lio: joiner, sae: host }), { joiner: ROOM, host: limit });
      expect(await join(made[0]!.code, h.joiner, 1)).toBe("accepted");
      expect(await join(made[1]!.code, h.third, 1)).toBe("unavailable");
      expect((await h.store.find(made[1]!.code))!.accepted).toBeNull();
      expect(await join(made[1]!.code, h.third, 2)).toBe("accepted");
    },
    timeout,
  );

  it(
    "a player with one place left who makes two invites and joins one, all at once, gets exactly one",
    async () => {
      const h = setup();
      const [host, player] = [h.freshHost(), h.freshHost()];
      const theirs = { ...invite(h), host };
      await h.store.save(theirs, ROOM);
      const mine = () => h.store.save({ ...invite(h), host: player }, 1);
      const join = () =>
        h.store.accept(theirs.code, player, h.write({ lio: player, sae: host }), { joiner: 1, host: ROOM });
      const results: string[] = await Promise.all([mine(), join(), mine()]);
      expect(results.filter((r) => r === "limit")).toHaveLength(2);
    },
    timeout,
  );

  it(
    "two players taking two invites of a host with one place left make exactly one match",
    async () => {
      const h = setup();
      const host = h.freshHost();
      const made = [0, 1].map((): Invite => ({ ...invite(h), host }));
      for (const one of made) await h.store.save(one, ROOM);
      const results = await Promise.all(
        [h.joiner, h.third].map((joiner, i) =>
          h.store.accept(made[i]!.code, joiner, h.write({ lio: joiner, sae: host }), { joiner: ROOM, host: 1 }),
        ),
      );
      expect(results.toSorted((a, b) => a.localeCompare(b))).toEqual(["accepted", "unavailable"]);
    },
    timeout,
  );

  it(
    "two players joining each other's invites at once never wait for each other for ever",
    async () => {
      const h = setup();
      for (let round = 0; round < 4; round++) {
        const [one, two] = [h.freshHost(), h.freshHost()];
        const [a, b] = [one, two].map((host): Invite => ({ ...invite(h), host })) as [Invite, Invite];
        await h.store.save(a, ROOM);
        await h.store.save(b, ROOM);
        const results = await Promise.all([
          h.store.accept(a.code, two, h.write({ lio: two, sae: one }), { joiner: 2, host: 2 }),
          h.store.accept(b.code, one, h.write({ lio: one, sae: two }), { joiner: 2, host: 2 }),
        ]);
        // Each invite already held its host's place, so both end with exactly two games.
        expect(results).toEqual(["accepted", "accepted"]);
      }
    },
    timeout,
  );
}
