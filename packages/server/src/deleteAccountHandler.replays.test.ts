// What deleting an account does to stored replays, which name both players: a replay the opponent keeps (they own the
// Full Game, and it is among their last 5) stays with the deleted player's id taken out; every other one is removed.
import { describe, expect, it } from "vitest";
import { MemoryArchiveStore } from "./archiveStore.ts";
import { handleDeleteAccount } from "./deleteAccountHandler.ts";
import type { DeleteAccountDeps } from "./deleteAccountHandler.ts";
import { DELETED_PLAYER } from "./matchRow.ts";
import { memoryAccounts } from "./test/accounts.ts";
import { post, TOKENS } from "./test/handler.ts";
import { MATCH, NOW, ruleset } from "./test/match.ts";
import { finishedMatch } from "./test/replays.ts";

const DELETE = post("token-alice", { confirm: true });

/** Alice and bob's finished match with its replay stored; bob owns the Full Game when `owns`. */
async function world(owns: boolean) {
  const { store, archives } = await finishedMatch("resign");
  if (owns) await store.entitlements.grant("bob", { platform: "web", source: "test" });
  const logged: string[] = [];
  const deps: DeleteAccountDeps = {
    store,
    archives,
    ends: store,
    notify: undefined,
    ruleset: (id) => (id === ruleset.id ? ruleset : undefined),
    accounts: memoryAccounts(store, () => [MATCH]).accounts,
    authenticate: async (token) => TOKENS[token] ?? null,
    now: () => NOW + 1_000,
    log: (line) => logged.push(line),
  };
  return { store, archives, deps, logged };
}

describe("deleting an account and its stored replays", () => {
  it("keeps the opponent's kept replay as it was, without the deleted player's id", async () => {
    const w = await world(true);
    const before = await w.archives.get(MATCH);
    expect((await handleDeleteAccount(w.deps, DELETE)).status).toBe(200);
    const after = await w.archives.get(MATCH);
    expect(after).toEqual({ ...before, players: { lio: DELETED_PLAYER, sae: "bob" } });
    expect(JSON.stringify(after)).not.toContain("alice");
  });

  it("removes the replay when the opponent does not keep it", async () => {
    const w = await world(false);
    await handleDeleteAccount(w.deps, DELETE);
    expect(await w.archives.list()).toEqual([]);
  });

  it("removes a replay rather than leave the id in it when it cannot be rewritten or looked up", async () => {
    const down = () => Promise.reject(new Error("down"));
    const broken: ((w: Awaited<ReturnType<typeof world>>) => void)[] = [
      (w) => (w.archives.get = down),
      (w) => (w.archives.put = down),
      (w) => (w.deps.ends = { keptForOwners: down }),
    ];
    for (const breakIt of broken) {
      const w = await world(true);
      breakIt(w);
      expect((await handleDeleteAccount(w.deps, DELETE)).status).toBe(200);
      expect(w.archives.has(MATCH)).toBe(false);
      expect(w.logged.join()).not.toMatch(/alice|down/);
    }
  });

  it("keeps the opponent's replay when the lookup and the write each fail once", async () => {
    const w = await world(true);
    const failOnce = <A extends unknown[], T>(real: (...args: A) => Promise<T>) => {
      let calls = 0;
      return (...args: A) => (++calls === 1 ? Promise.reject(new Error("down")) : real(...args));
    };
    w.deps.ends = { keptForOwners: failOnce((ids: readonly string[]) => w.store.keptForOwners(ids)) };
    w.archives.put = failOnce(w.archives.put.bind(w.archives));
    expect((await handleDeleteAccount(w.deps, DELETE)).status).toBe(200);
    expect((await w.archives.get(MATCH))?.players).toEqual({ lio: DELETED_PLAYER, sae: "bob" });
  });

  it("a kept replay with no stored file is left to be rebuilt on request", async () => {
    const w = await world(true);
    w.deps.archives = new MemoryArchiveStore();
    expect((await handleDeleteAccount(w.deps, DELETE)).status).toBe(200);
    expect(await w.deps.archives.list()).toEqual([]);
    expect(w.logged.join()).not.toContain("failed");
  });
});
