// The ReplayEndStore contract (#862): what both MemoryStore and SupabaseStore must do for the replay clean-up,
// checked only through the port, so one suite runs against the fake (stores.contract.test.ts) and the real `match`
// table (stores.contract.stack.test.ts).
import type { HostResult } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import type { ReplayEndStore } from "../../replayEndStore.ts";
import type { MatchWrite } from "../../store.ts";
import { writeOf } from "../stack.ts";

/** What one contract test works with; `setup` gives a fresh one at the start of each test. */
export type ReplayEndStoreHarness = {
  store: ReplayEndStore;
  /** A new match at seq 0 with a fresh id, not put in. */
  fresh(): HostResult;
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
}
