// The ReplayEndStore contract (#862): what both MemoryStore and SupabaseStore must do for the replay clean-up,
// checked only through the port, so one suite runs against the fake (stores.contract.test.ts) and the real `match`
// table (stores.contract.stack.test.ts). Which replays an owner of the Full Game keeps is part of it.
import { OWNER_KEPT_REPLAYS, RULES_CHANGED_REASON, VOID_REASON } from "@terminal-dusk/host";
import type { HostResult, MatchConfig, PlayerId } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import type { ReplayEndStore } from "../../replayEndStore.ts";
import type { MatchWrite } from "../../store.ts";
import { writeOf } from "../stack.ts";

/** What one contract test works with; `setup` gives a fresh one at the start of each test. */
export type ReplayEndStoreHarness = {
  store: ReplayEndStore;
  /** A new match at seq 0 with a fresh id, not put in, between these players when given. */
  fresh(players?: MatchConfig["players"]): HostResult;
  /** A fresh player with no games who owns nothing. */
  player(): PlayerId;
  /** Gives the player the Full Game. */
  give(player: PlayerId): Promise<void>;
  /** Takes it away again, as a refund does. */
  takeBack(player: PlayerId): Promise<void>;
  /** A fresh match id that nothing stores. */
  unknownId(): string;
  /** Puts in a match row (and its other rows) as they are, outside `commit`. */
  putIn(write: MatchWrite): Promise<void>;
};

/** A write of `game` whose match row says the game ended (by resignation) at `updatedAt`. */
export function overAt(game: HostResult, updatedAt: number): MatchWrite {
  const write = writeOf(game);
  return {
    ...write,
    record: { ...write.record, status: { kind: "over", winner: "sae", reason: "resign" }, updatedAt },
  };
}

const byId = (a: { matchId: string }, b: { matchId: string }): number => (a.matchId < b.matchId ? -1 : 1);

/** Ids in the order both stores give them: by character, never by a language's alphabet. */
const byText = (a: string, b: string): number => (a < b ? -1 : 1);

/** Puts in `count` finished games of `player` on alternating sides, `apart` ms apart: their ids, oldest first. */
async function finishedGames(h: ReplayEndStoreHarness, player: PlayerId, count: number, from: number, apart = 1) {
  const ids: string[] = [];
  for (let n = 0; n < count; n++) {
    const players = n % 2 === 0 ? { lio: player, sae: h.player() } : { lio: h.player(), sae: player };
    const write = overAt(h.fresh(players), from + n * apart);
    await h.putIn(write);
    ids.push(write.record.matchId);
  }
  return ids;
}

export function replayEndStoreContract(setup: () => ReplayEndStoreHarness, timeout?: number): void {
  it(
    "ended gives each known match's id, whether it is over, and its row's updatedAt; an unknown id gives nothing",
    async () => {
      const { store, fresh, unknownId, putIn } = setup();
      const active = fresh();
      const over = overAt(fresh(), 1_700_000_123_456);
      await putIn(writeOf(active));
      await putIn(over);
      const ids = [active.record.matchId, over.record.matchId, unknownId()];
      const ended = await store.ended(ids);
      expect(ended.toSorted(byId)).toEqual(
        [
          { matchId: active.record.matchId, over: false, updatedAt: active.record.updatedAt },
          { matchId: over.record.matchId, over: true, updatedAt: 1_700_000_123_456 },
        ].toSorted(byId),
      );
    },
    timeout,
  );

  it(
    "ended of no ids gives nothing",
    async () => {
      const { store } = setup();
      expect(await store.ended([])).toEqual([]);
    },
    timeout,
  );

  const END = 1_700_000_000_000;
  const kept = async (h: ReplayEndStoreHarness, ids: readonly string[]) =>
    (await h.store.keptForOwners(ids)).toSorted(byText);

  it(
    "keptForOwners gives an owner's 5 newest finished games, whichever side they played, and none of a free player's",
    async () => {
      const h = setup();
      const [owner, free] = [h.player(), h.player()];
      await h.give(owner);
      const owned = await finishedGames(h, owner, OWNER_KEPT_REPLAYS + 2, END);
      const unowned = await finishedGames(h, free, 1, END);
      expect(await kept(h, [...owned, ...unowned, h.unknownId()])).toEqual(owned.slice(2).toSorted(byText));
      // Asked about an old one alone, the newer ones still count.
      expect(await kept(h, [owned[1]!])).toEqual([]);
      expect(await kept(h, [owned[2]!])).toEqual([owned[2]]);
      expect(await kept(h, [])).toEqual([]);
    },
    timeout,
  );

  it(
    "keptForOwners breaks a tie in end time by the highest ids, as the app's own list does",
    async () => {
      const h = setup();
      const owner = h.player();
      await h.give(owner);
      const ids = await finishedGames(h, owner, OWNER_KEPT_REPLAYS + 2, END, 0);
      expect(await kept(h, ids)).toEqual(ids.toSorted(byText).slice(2));
    },
    timeout,
  );

  it(
    "keptForOwners keeps a game for either owner, and stops when the Full Game is taken back",
    async () => {
      const h = setup();
      const [first, second] = [h.player(), h.player()];
      const shared = overAt(h.fresh({ lio: first, sae: second }), END);
      await h.putIn(shared);
      const id = shared.record.matchId;
      await finishedGames(h, first, OWNER_KEPT_REPLAYS, END + 1);
      await h.give(first);
      expect(await kept(h, [id])).toEqual([]);
      await h.give(second);
      expect(await kept(h, [id])).toEqual([id]);
      await h.takeBack(second);
      expect(await kept(h, [id])).toEqual([]);
    },
    timeout,
  );

  it(
    "keptForOwners passes over games still being played and voided ones: they are not kept and take no place",
    async () => {
      const h = setup();
      const owner = h.player();
      await h.give(owner);
      const ids = await finishedGames(h, owner, OWNER_KEPT_REPLAYS, END);
      const others: string[] = [];
      for (const reason of [null, VOID_REASON, RULES_CHANGED_REASON]) {
        const write = overAt(h.fresh({ lio: owner, sae: h.player() }), END + 100);
        if (reason === null) write.record.status = { kind: "active" };
        else write.record.status = { kind: "over", winner: null, reason };
        await h.putIn(write);
        others.push(write.record.matchId);
      }
      expect(await kept(h, [...ids, ...others])).toEqual(ids.toSorted(byText));
    },
    timeout,
  );
}
