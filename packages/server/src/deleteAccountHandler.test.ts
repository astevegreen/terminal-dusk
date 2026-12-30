// Deleting an account (#744) over in-memory stores: who may, that every active match ends as that player's
// resignation before anything is erased, and that a failure never removes the sign-in while a match is still on.
import { VOID_REASON } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { MemoryArchiveStore } from "./archiveStore.ts";
import { handleDeleteAccount } from "./deleteAccountHandler.ts";
import type { DeleteAccountDeps } from "./deleteAccountHandler.ts";
import { MemoryStore } from "./store.ts";
import { memoryAccounts } from "./test/accounts.ts";
import { json, post, TOKENS } from "./test/handler.ts";
import { NOW } from "./test/match.ts";
import { officialRuleset, rankedMatch, rulesetFor } from "./test/ranked.ts";

const YES = { confirm: true };

function world() {
  const store = new MemoryStore();
  const ids = ["ranked-1", "ranked-2"];
  const add = (matchId: string): void => {
    const { record, secret, frames } = rankedMatch({ matchId });
    store.insert(matchId, { record, secret, frames });
  };
  ids.forEach(add);
  const archives = new MemoryArchiveStore();
  const fake = memoryAccounts(store, () => ids);
  const logged: string[] = [];
  const deps: DeleteAccountDeps = {
    store,
    archives,
    ends: store,
    notify: undefined,
    ruleset: (id) => rulesetFor(id) ?? undefined,
    accounts: fake.accounts,
    authenticate: async (token) => TOKENS[token] ?? null,
    now: () => NOW + 1,
    log: (line) => logged.push(line),
  };
  return { ...fake, store, archives, deps, logged, ids, add };
}

describe("who may delete an account", () => {
  it.each([
    ["GET", { ...post("token-alice", YES), method: "GET" }, 405, "methodNotAllowed"],
    ["no sign-in", post(null, YES), 401, "notSignedIn"],
    ["a bad token", post("nope", YES), 401, "notSignedIn"],
    ["no confirmation", post("token-alice", {}), 400, "illegalAnswer"],
    ["a confirmation that is not true", post("token-alice", { confirm: "yes" }), 400, "illegalAnswer"],
    ["a body that is not JSON", post("token-alice", "{"), 400, "illegalAnswer"],
  ] as const)("%s is refused and nothing is touched", async (_name, request, status, code) => {
    const w = world();
    const reply = await handleDeleteAccount(w.deps, request);
    expect(reply.status).toBe(status);
    expect(json(reply)).toMatchObject({ ok: false, error: { code } });
    expect(w.calls).toEqual([]);
  });

  it("answers OPTIONS with 204", async () => {
    expect((await handleDeleteAccount(world().deps, { ...post(null, ""), method: "OPTIONS" })).status).toBe(204);
  });

  it("deletes the signed-in player, whatever player the body names", async () => {
    const w = world();
    await handleDeleteAccount(w.deps, post("token-alice", { confirm: true, player: "bob" }));
    expect([...w.removed]).toEqual(["alice"]);
  });
});

describe("what deleting does", () => {
  it("ends every active match as the player's resignation, so the opponent wins and is rated", async () => {
    const w = world();
    const reply = await handleDeleteAccount(w.deps, post("token-alice", YES));
    expect(reply.status).toBe(200);
    expect(json(reply)).toEqual({ ok: true });
    for (const id of w.ids) {
      const { record, secret } = w.store.stored(id)!;
      expect(record.status).toEqual({ kind: "over", winner: "sae", reason: "resigned" });
      expect(secret.log.at(-1)).toEqual({ system: "resign", side: "lio" });
      expect(w.store.ratingChanges(id).map((c) => c.player)).toEqual(["alice", "bob"]);
    }
  });

  it("withdraws searches, ends matches and erases before removing the sign-in, then clears leftovers", async () => {
    const w = world();
    await handleDeleteAccount(w.deps, post("token-alice", YES));
    const round = ["withdraw", "activeMatches", "erase"];
    expect(w.calls).toEqual([...round, "removeUser", ...round]);
  });

  it("drops the stored replays, which hold player ids (they are rebuilt on request)", async () => {
    const w = world();
    await handleDeleteAccount(w.deps, post("token-alice", YES));
    expect(w.archives.puts).toBe(2);
    expect(await w.archives.list()).toEqual([]);
  });

  it("ends a match that was made while the sign-in was being removed", async () => {
    const w = world();
    const remove = w.deps.accounts.removeUser;
    w.deps.accounts.removeUser = async (player) => {
      await remove(player);
      w.ids.push("late");
      w.add("late");
    };
    expect((await handleDeleteAccount(w.deps, post("token-alice", YES))).status).toBe(200);
    expect(w.store.stored("late")!.record.status).toMatchObject({ winner: "sae", reason: "resigned" });
  });
});

describe("a match that can't be resigned is voided (the owner's decision, 9 Dec 2026)", () => {
  const VOIDED = { kind: "over", winner: null, reason: VOID_REASON };

  /** Checks each match ended voided: no winner, no seed, nobody rated, and bob's frame shows it. */
  function expectVoided(w: ReturnType<typeof world>): void {
    for (const id of w.ids) {
      const { record, frames } = w.store.stored(id)!;
      expect(record.status).toEqual(VOIDED);
      expect(record.seed).toBeUndefined();
      expect(frames.sae.view.public.status).toEqual(VOIDED);
      expect(frames.sae.decision).toBeNull();
      expect(w.store.ratingChanges(id)).toEqual([]);
    }
  }

  it("a match on a ruleset the server no longer has: deleted (200), the match voided, nobody rated", async () => {
    const w = world();
    w.deps.ruleset = () => undefined;
    const reply = await handleDeleteAccount(w.deps, post("token-alice", YES));
    expect(reply.status).toBe(200);
    expect([...w.removed]).toEqual(["alice"]);
    expectVoided(w);
    expect(w.logged).toContain("delete-account match=ranked-1 error=unknownRuleset");
    expect(w.logged).toContain("delete-account match=ranked-1 voided");
    expect(await w.archives.list()).toEqual([]);
  });

  it("a resignation the host refuses (a clock behind the match's last update): deleted, the match voided", async () => {
    const w = world();
    w.deps.now = () => NOW - 1_000;
    const reply = await handleDeleteAccount(w.deps, post("token-alice", YES));
    expect(reply.status).toBe(200);
    expect([...w.removed]).toEqual(["alice"]);
    expectVoided(w);
    expect(w.logged).toContain("delete-account match=ranked-1 error=invalidTime");
  });

  it("a repeat call is safe: the voided matches stay voided and nobody is rated", async () => {
    const w = world();
    w.deps.ruleset = () => undefined;
    await handleDeleteAccount(w.deps, post("token-alice", YES));
    const before = w.ids.map((id) => w.store.stored(id));
    expect((await handleDeleteAccount(w.deps, post("token-alice", YES))).status).toBe(200);
    expect(w.ids.map((id) => w.store.stored(id))).toEqual(before);
    expectVoided(w);
  });

  it("a resignation beaten by the opponent's move is tried again, not voided: the opponent still wins", async () => {
    const w = world();
    const load = w.store.load.bind(w.store);
    let raced = false;
    w.store.load = async (id) => {
      const loaded = await load(id);
      if (!raced && loaded !== null) {
        raced = true; // the opponent's move lands between the resignation's read and its save
        const { record, secret, frames } = w.store.stored(id)!;
        await w.store.commit(id, record.seq, { record: { ...record, seq: record.seq + 1 }, secret, frames });
      }
      return loaded;
    };
    expect((await handleDeleteAccount(w.deps, post("token-alice", YES))).status).toBe(200);
    expect(w.logged).toContain("delete-account match=ranked-1 error=staleSeq");
    expect(w.logged.join()).not.toContain("voided");
    for (const id of w.ids) {
      expect(w.store.stored(id)!.record.status).toEqual({ kind: "over", winner: "sae", reason: "resigned" });
    }
  });

  it("a match that resigns normally still ends as a resignation, beside one that is voided", async () => {
    const w = world();
    w.deps.ruleset = (id) => (id === officialRuleset.id ? undefined : (rulesetFor(id) ?? undefined));
    const { record, secret, frames } = rankedMatch({ matchId: "modded", official: false });
    w.store.insert("modded", { record, secret, frames });
    w.ids.push("modded");
    expect((await handleDeleteAccount(w.deps, post("token-alice", YES))).status).toBe(200);
    expect(w.store.stored("ranked-1")!.record.status).toEqual(VOIDED);
    expect(w.store.stored("modded")!.record.status).toEqual({ kind: "over", winner: "sae", reason: "resigned" });
  });
});

describe("failures", () => {
  it("a match the store can't read keeps the account: 409 matchesNotEnded, sign-in not removed", async () => {
    const w = world();
    w.store.load = () => Promise.reject(new Error("secret database text"));
    const reply = await handleDeleteAccount(w.deps, post("token-alice", YES));
    expect(reply.status).toBe(409);
    expect(json(reply)).toMatchObject({ error: { code: "matchesNotEnded" } });
    expect(w.calls).not.toContain("removeUser");
  });

  it.each(["withdraw", "activeMatches", "erase", "removeUser"] as const)(
    "a failing %s gives 500 storageFailed with none of its text, and trying again works",
    async (call) => {
      const w = world();
      w.failing.add(call);
      const reply = await handleDeleteAccount(w.deps, post("token-alice", YES));
      expect(reply.status).toBe(500);
      expect(json(reply)).toMatchObject({ error: { code: "storageFailed" } });
      expect(reply.body + w.logged.join()).not.toContain("secret");
      expect([...w.removed]).toEqual([]);
      w.failing.clear();
      expect((await handleDeleteAccount(w.deps, post("token-alice", YES))).status).toBe(200);
      expect([...w.removed]).toEqual(["alice"]);
    },
  );

  it("once the sign-in is gone the answer is 200, even if clearing leftovers or replays fails; that is logged", async () => {
    const w = world();
    w.archives.remove = () => Promise.reject(new Error("secret"));
    const remove = w.deps.accounts.removeUser;
    w.deps.accounts.removeUser = async (player) => {
      await remove(player);
      w.failing.add("erase");
    };
    expect((await handleDeleteAccount(w.deps, post("token-alice", YES))).status).toBe(200);
    expect(w.logged).toContain("delete-account leftovers=failed");
    expect(w.logged).toContain("delete-account replays=failed");
    expect(w.logged.join()).not.toMatch(/alice|secret/);
  });
});
