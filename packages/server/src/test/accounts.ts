// Test helpers for deleting an account (#744): an in-memory `AccountStore` over a `MemoryStore`, with the player ids it
// removed and a switch for each call that should fail.
import type { PlayerId } from "@terminal-dusk/host";
import type { AccountStore } from "../accountStore.ts";
import { later } from "../later.ts";
import type { MemoryStore } from "../store.ts";

export type AccountCall = keyof AccountStore;

/** An `AccountStore` whose matches are `ids` in `store`. `calls` lists every call; `failing` makes a call reject. */
export function memoryAccounts(store: MemoryStore, ids: () => string[]) {
  const calls: AccountCall[] = [];
  const failing = new Set<AccountCall>();
  const removed = new Set<PlayerId>();
  const run = <T>(name: AccountCall, work: () => T): Promise<T> =>
    later(() => {
      calls.push(name);
      if (failing.has(name)) throw new Error(`secret database text from ${name}`);
      return work();
    });
  const seated = (player: PlayerId, over: boolean): string[] =>
    ids().filter((id) => {
      const record = store.stored(id)?.record;
      return (
        record !== undefined &&
        (record.status.kind === "over") === over &&
        (record.players.lio === player || record.players.sae === player)
      );
    });
  const accounts: AccountStore = {
    withdraw: () => run("withdraw", () => undefined),
    activeMatches: (player) => run("activeMatches", () => seated(player, false)),
    erase: (player) => run("erase", () => (seated(player, false).length > 0 ? null : seated(player, true))),
    removeUser: (player) =>
      run("removeUser", () => {
        removed.add(player);
      }),
  };
  return { accounts, calls, failing, removed };
}
