// The replay Edge Function's handler (#811, criteria 5, 7, 8 and 16): who gets a finished game's recording, every
// refusal's status and code, a missing archive built once, and the 5-day limit.
import { describe, expect, it } from "vitest";
import { REPLAY_KEEP_MS } from "./archive.ts";
import type { ArchiveStore } from "./archiveStore.ts";
import { CORS_HEADERS } from "./http.ts";
import { handleReplay } from "./replayHandler.ts";
import { REBUILD_RETRY_MS } from "./replayRebuilds.ts";
import type { MatchStore } from "./store.ts";
import { json, post } from "./test/handler.ts";
import { voidMatch } from "./submit.ts";
import { MATCH, NOW, ruleset, setup } from "./test/match.ts";
import { brokenArchives } from "./test/replays.ts";
import { replayHandlerWorld } from "./test/replayHandler.ts";

const ASK = { matchId: MATCH };
const MINUTE = 60_000;

/** An archive store wrapper that counts gets and puts. */
function counted(inner: ArchiveStore): ArchiveStore & { gets: number; puts: number } {
  const store = {
    gets: 0,
    puts: 0,
    get: (id: string) => {
      store.gets += 1;
      return inner.get(id);
    },
    put: (id: string, archive: Parameters<ArchiveStore["put"]>[1]) => {
      store.puts += 1;
      return inner.put(id, archive);
    },
    list: () => inner.list(),
    remove: (ids: readonly string[]) => inner.remove(ids),
  };
  return store;
}

const refusalOf = (code: string) => ({ ok: false, error: { code, message: expect.any(String) } });

describe("criterion 5: a finished match's recording, for every caller mayReadReplay allows", () => {
  for (const [who, token] of [
    ["LIO", "token-alice"],
    ["SAE", "token-bob"],
    ["a signed-in stranger with the watch link", "token-mallory"],
    ["a signed-out caller with the watch link", null],
  ] as const) {
    it(`${who} gets 200 with exactly matchId, seedHash, status and frames, one frame per step`, async () => {
      const world = await replayHandlerWorld();
      const reply = await handleReplay(world.deps, post(token, ASK));
      expect(reply.status).toBe(200);
      const body = json(reply) as { recording: Record<string, unknown> & { frames: unknown[] } };
      expect(Object.keys(body)).toEqual(["recording"]);
      expect(Object.keys(body.recording).sort()).toEqual(["frames", "matchId", "seedHash", "status"]);
      expect(body.recording.matchId).toBe(MATCH);
      expect(body.recording.seedHash).toBe(world.record.seedHash);
      expect(body.recording.status).toEqual(world.record.status);
      expect(body.recording.frames).toHaveLength(world.secret.log.length + 1);
    });
  }

  it("an unknown sign-in token counts as signed out, and is still served", async () => {
    const world = await replayHandlerWorld("resign");
    expect((await handleReplay(world.deps, post("token-unknown", ASK))).status).toBe(200);
  });
});

describe("criterion 7: refusals", () => {
  it("an active match gives 409 gameNotOver with no frames, before Storage is read", async () => {
    const { store } = setup();
    const world = await replayHandlerWorld();
    const archives = counted(world.archives);
    const reply = await handleReplay({ ...world.deps, store, archives }, post("token-alice", ASK));
    expect(reply.status).toBe(409);
    expect(json(reply)).toEqual(refusalOf("gameNotOver"));
    expect(archives.gets + archives.puts).toBe(0);
  });

  it("a match voided by account deletion gives 410 noReplay with no frames, before Storage is read", async () => {
    const { store, deps } = setup();
    expect((await voidMatch(deps, { matchId: MATCH, now: NOW + 1 })).ok).toBe(true);
    const world = await replayHandlerWorld();
    const archives = counted(world.archives);
    const reply = await handleReplay({ ...world.deps, store, archives }, post("token-alice", ASK));
    expect(reply.status).toBe(410);
    expect(json(reply)).toEqual(refusalOf("noReplay"));
    expect(archives.gets + archives.puts).toBe(0);
  });

  it("an unknown match and a caller mayRead refuses both give the same 404 matchNotFound", async () => {
    const world = await replayHandlerWorld();
    const unknown = await handleReplay(world.deps, post("token-alice", { matchId: "no-such-match" }));
    const strict = { ...world.deps, mayRead: (caller: string | null) => caller === "alice" || caller === "bob" };
    const stranger = await handleReplay(strict, post("token-mallory", ASK));
    const signedOut = await handleReplay(strict, post(null, ASK));
    for (const reply of [unknown, stranger, signedOut]) {
      expect(reply.status).toBe(404);
      expect(json(reply)).toEqual(json(unknown));
    }
    expect(json(unknown)).toEqual(refusalOf("matchNotFound"));
    expect((await handleReplay(strict, post("token-bob", ASK))).status).toBe(200);
  });

  it("a body without a non-empty string matchId gives 400 illegalRequest", async () => {
    const world = await replayHandlerWorld("resign");
    for (const body of ["{not json", "[]", {}, { matchId: "" }, { matchId: 7 }, "null"]) {
      const reply = await handleReplay(world.deps, post("token-alice", body));
      expect(reply.status).toBe(400);
      expect(json(reply)).toEqual(refusalOf("illegalRequest"));
    }
  });

  it("any method but POST and OPTIONS gives 405 methodNotAllowed; OPTIONS gives the CORS preflight", async () => {
    const world = await replayHandlerWorld("resign");
    for (const method of ["GET", "PUT", "DELETE"]) {
      const reply = await handleReplay(world.deps, { method, authorization: null, body: "" });
      expect(reply.status).toBe(405);
      expect(json(reply)).toEqual(refusalOf("methodNotAllowed"));
    }
    expect(await handleReplay(world.deps, { method: "OPTIONS", authorization: null, body: "" })).toEqual({
      status: 204,
      headers: { ...CORS_HEADERS },
      body: "",
    });
  });

  it("a storage failure gives 500 storageFailed: the match store, or the archive store", async () => {
    const world = await replayHandlerWorld("resign");
    const brokenStore: MatchStore = {
      load: () => Promise.reject(new Error("down")),
      commit: (id, seq, write) => world.store.commit(id, seq, write),
      ratings: (players) => world.store.ratings(players),
    };
    for (const deps of [
      { ...world.deps, store: brokenStore },
      { ...world.deps, archives: brokenArchives("throws") },
      { ...world.deps, archives: brokenArchives("rejects") },
    ]) {
      const reply = await handleReplay(deps, post("token-alice", ASK));
      expect(reply.status).toBe(500);
      expect(json(reply)).toEqual(refusalOf("storageFailed"));
    }
  });

  it("never throws: a clock or sign-in that throws gives 500 internalError", async () => {
    const world = await replayHandlerWorld("resign");
    const thrown = {
      ...world.deps,
      now: () => {
        throw new Error("clock");
      },
    };
    const reply = await handleReplay(thrown, post("token-alice", ASK));
    expect(reply.status).toBe(500);
    expect(json(reply)).toEqual(refusalOf("internalError"));
  });

  it("every reply carries the CORS headers", async () => {
    const world = await replayHandlerWorld("resign");
    const requests = [
      post("token-alice", ASK),
      post("token-alice", "{"),
      { method: "GET", authorization: null, body: "" },
    ];
    for (const request of requests) {
      const { headers } = await handleReplay(world.deps, request);
      expect(headers).toMatchObject(CORS_HEADERS);
    }
  });
});

describe("criterion 8: a finished match with no stored archive", () => {
  it("is built and stored by the first allowed request and served; later requests read the stored file", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    const archives = counted(world.deps.archives);
    const deps = { ...world.deps, archives };
    const first = await handleReplay(deps, post(null, ASK));
    expect(first.status).toBe(200);
    expect(archives.puts).toBe(1);
    const second = await handleReplay(deps, post("token-bob", ASK));
    expect(second.status).toBe(200);
    expect(archives.puts).toBe(1);
    expect(json(second)).toEqual(json(first));
  });

  it("when only storing the rebuilt archive fails, it is still served and logged once; it is stored again after 5 minutes", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    let puts = 0;
    const archives: ArchiveStore = {
      get: () => Promise.resolve(null),
      put: () => {
        puts += 1;
        return Promise.reject(new Error("bucket down"));
      },
      list: () => Promise.resolve([]),
      remove: () => Promise.resolve(),
    };
    const deps = { ...world.deps, archives };
    const reply = await handleReplay(deps, post(null, ASK));
    expect(reply.status).toBe(200);
    const body = json(reply) as { recording: Record<string, unknown> };
    expect(Object.keys(body.recording).sort()).toEqual(["frames", "matchId", "seedHash", "status"]);
    expect(world.logged.filter((line) => line.includes("archive="))).toEqual([
      `replay match="${MATCH}" archive=storageFailed`,
    ]);
    expect(puts).toBe(1);
    const soon = await handleReplay(deps, post(null, ASK));
    expect(soon.status).toBe(200);
    expect(json(soon)).toEqual(json(reply));
    expect(puts).toBe(1);
    world.setNow(world.deps.now() + REBUILD_RETRY_MS + 1);
    expect((await handleReplay(deps, post(null, ASK))).status).toBe(200);
    expect(puts).toBe(2);
  });

  it("requests for one match while its archive is rebuilt share one build and one store", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    const archives = counted(world.deps.archives);
    const deps = { ...world.deps, archives };
    const replies = await Promise.all([1, 2, 3].map(() => handleReplay(deps, post(null, ASK))));
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(archives.puts).toBe(1);
    expect(json(replies[1]!)).toEqual(json(replies[0]!));
    expect(json(replies[2]!)).toEqual(json(replies[0]!));
  });

  it("a match whose archive cannot be built is not built again for 5 minutes", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    let looked = 0;
    // A ruleset with no cards cannot replay the saved game, so the check of the rebuilt archive fails.
    const broken = { ...ruleset, cards: [] };
    const deps = { ...world.deps, ruleset: () => (looked++, broken) };
    expect((await handleReplay(deps, post(null, ASK))).status).toBe(500);
    expect((await handleReplay(deps, post(null, ASK))).status).toBe(500);
    expect(world.logged.filter((line) => line.includes("archive="))).toHaveLength(1);
    world.setNow(world.deps.now() + REBUILD_RETRY_MS + 1);
    expect((await handleReplay(deps, post(null, ASK))).status).toBe(500);
    expect(world.logged.filter((line) => line.includes("archive="))).toHaveLength(2);
    expect(looked).toBe(3);
  });

  it("a refused caller builds nothing", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    const archives = counted(world.deps.archives);
    const deps = { ...world.deps, archives, mayRead: () => false };
    expect((await handleReplay(deps, post("token-mallory", ASK))).status).toBe(404);
    expect(archives.gets + archives.puts).toBe(0);
  });

  it("a ruleset the server does not have gives 500 internalError, and nothing is stored", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    const archives = counted(world.deps.archives);
    const reply = await handleReplay({ ...world.deps, archives, ruleset: () => undefined }, post(null, ASK));
    expect(reply.status).toBe(500);
    expect(json(reply)).toEqual(refusalOf("internalError"));
    expect(archives.puts).toBe(0);
  });
});

describe("criterion 16: the 5-day limit, on a test clock", () => {
  for (const keep of [true, false]) {
    const file = keep ? "with the file still there" : "with no file";
    it(`5 days less a minute after the end is served, ${file}`, async () => {
      const world = await replayHandlerWorld("resign", { keep });
      world.setNow(world.record.updatedAt + REPLAY_KEEP_MS - MINUTE);
      expect((await handleReplay(world.deps, post("token-alice", ASK))).status).toBe(200);
    });

    it(`5 days plus a minute after the end gives 410 replayExpired with no frames, for every caller, ${file}`, async () => {
      const world = await replayHandlerWorld("resign", { keep });
      const archives = counted(world.deps.archives);
      world.setNow(world.record.updatedAt + REPLAY_KEEP_MS + MINUTE);
      for (const token of ["token-alice", "token-bob", "token-mallory", null]) {
        const reply = await handleReplay({ ...world.deps, archives }, post(token, ASK));
        expect(reply.status).toBe(410);
        expect(json(reply)).toEqual({
          ok: false,
          error: {
            code: "replayExpired",
            message: "Replays are kept for 5 days after the game ends. This one has expired.",
          },
        });
      }
      // Nothing rebuilds an expired archive, and Storage is not even read.
      expect(archives.gets + archives.puts).toBe(0);
    });
  }
});
