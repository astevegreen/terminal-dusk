// A buyer's last 5 online replays (the owner's decision of 27 Dec 2026): past the 5 days the replay function still serves
// a game that is among the 5 newest of a player who owns the Full Game, and only then.
import { OWNER_KEPT_REPLAYS } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { REPLAY_KEEP_MS } from "./archive.ts";
import { handleReplay } from "./replayHandler.ts";
import { overAt } from "./test/contracts/replayEndStore.ts";
import { json, post } from "./test/handler.ts";
import { created, MATCH } from "./test/match.ts";
import { replayHandlerWorld } from "./test/replayHandler.ts";

const ASK = { matchId: MATCH };
const YEAR = 365 * 24 * 60 * 60 * 1000;
const FULL_GAME = { platform: "web", source: "test" } as const;
const EXPIRED = { ok: false, error: { code: "replayExpired" } };

/** The finished match-1 a year on, with bob owning the Full Game, its file still stored or not. */
async function yearOn(keep = true) {
  const world = await replayHandlerWorld("resign", { keep });
  await world.store.entitlements.grant("bob", FULL_GAME);
  world.setNow(world.record.updatedAt + YEAR);
  return world;
}

describe("a game among an owner's 5 newest, past the 5 days", () => {
  it.each([true, false])("is served to its players and watch link holders (file stored: %s)", async (keep) => {
    const world = await yearOn(keep);
    for (const token of ["token-alice", "token-bob", "token-mallory", null]) {
      const reply = await handleReplay(world.deps, post(token, ASK));
      expect(reply.status).toBe(200);
      const { recording } = json(reply) as { recording: Record<string, unknown> };
      expect(Object.keys(recording).toSorted()).toEqual(["frames", "matchId", "seedHash", "status"]);
    }
  });

  it("is refused as expired once the Full Game is taken back", async () => {
    const world = await yearOn();
    await world.store.entitlements.revokeAll("bob");
    const reply = await handleReplay(world.deps, post("token-bob", ASK));
    expect(reply.status).toBe(410);
    expect(json(reply)).toMatchObject(EXPIRED);
  });

  it("is refused as expired once 5 newer games have ended", async () => {
    const world = await yearOn();
    for (let n = 1; n <= OWNER_KEPT_REPLAYS; n++) {
      expect((await handleReplay(world.deps, post("token-bob", ASK))).status).toBe(200);
      const id = `newer-${n}`;
      world.store.insert(id, overAt(created(id, { lio: "carol", sae: "bob" }), world.record.updatedAt + n));
    }
    expect((await handleReplay(world.deps, post("token-bob", ASK))).status).toBe(410);
  });

  it("says expired, not a server fault, when its file is gone and its rules are no longer known", async () => {
    const world = await yearOn(false);
    const reply = await handleReplay({ ...world.deps, ruleset: () => undefined }, post("token-bob", ASK));
    expect(reply.status).toBe(410);
    expect(json(reply)).toMatchObject(EXPIRED);
  });
});

describe("asking who keeps a replay", () => {
  it("happens only past the 5 days", async () => {
    const world = await replayHandlerWorld("resign");
    const asked: string[] = [];
    const ends = {
      keptForOwners: (ids: readonly string[]) => (asked.push(...ids), world.store.keptForOwners(ids)),
    };
    world.setNow(world.record.updatedAt + REPLAY_KEEP_MS);
    expect((await handleReplay({ ...world.deps, ends }, post(null, ASK))).status).toBe(200);
    expect(asked).toEqual([]);
    world.setNow(world.record.updatedAt + REPLAY_KEEP_MS + 1);
    expect((await handleReplay({ ...world.deps, ends }, post(null, ASK))).status).toBe(410);
    expect(asked).toEqual([MATCH]);
  });

  it("that fails is 500 storageFailed, so a kept replay is never called expired by mistake", async () => {
    const world = await yearOn();
    const ends = { keptForOwners: () => Promise.reject(new Error("db down secret")) };
    const reply = await handleReplay({ ...world.deps, ends }, post("token-bob", ASK));
    expect(reply.status).toBe(500);
    expect(json(reply)).toMatchObject({ error: { code: "storageFailed" } });
    expect(reply.body).not.toContain("secret");
  });
});
