// The replay archive (#811, Part A): built from the saved match with `hostArchive`, stored once per match, served
// as exactly four fields, and kept 5 days after the game ends.
import { leaksIn } from "@terminal-dusk/host/test/secret-leaks";
import { describe, expect, it } from "vitest";
import { buildAndStore, mayReadReplay, REPLAY_KEEP_MS, replayExpired, servedReplay, writeArchive } from "./archive.ts";
import { MemoryArchiveStore } from "./archiveStore.ts";
import { MATCH, ruleset, SEED, setup } from "./test/match.ts";
import { brokenArchives, finishedMatch } from "./test/replays.ts";

describe("criterion 1: a finished game stores its archive, one frame per step", () => {
  for (const how of ["play", "resign"] as const) {
    it(`a game that ends by ${how === "play" ? "play" : "resignation"} stores frames numbering log.length + 1, the last one over`, async () => {
      const world = await finishedMatch(how);
      const archive = (await world.archives.get(MATCH))!;
      expect(archive).not.toBeNull();
      expect(archive.matchId).toBe(MATCH);
      expect(archive.frames).toHaveLength(world.secret.log.length + 1);
      expect(archive.frames.at(-1)!.view.public.status.kind).toBe("over");
      expect(archive.frames.at(-1)!.seq).toBe(world.record.seq);
      expect(archive.status).toEqual(world.record.status);
    });
  }
});

describe("criterion 3: nothing stored for an active match or an archive that does not check out", () => {
  it("an active match stores nothing (gameNotOver)", async () => {
    const { start } = setup();
    const archives = new MemoryArchiveStore();
    expect(await writeArchive(archives, ruleset, start.record, start.secret)).toBe("gameNotOver");
    expect(archives.puts).toBe(0);
  });

  it("a tampered secret stores nothing (verifyFailed), and the failure holds no seed", async () => {
    const world = await finishedMatch("play");
    const archives = new MemoryArchiveStore();
    const tampered = { ...world.secret, log: world.secret.log.slice(0, -1) };
    const stored = await buildAndStore(archives, ruleset, world.record, tampered);
    expect(stored).toEqual({ archive: null, failure: "verifyFailed" });
    expect(JSON.stringify(stored)).not.toContain(SEED);
    expect(archives.puts).toBe(0);
  });

  it("an archive store that throws or rejects gives storageFailed and never throws", async () => {
    const world = await finishedMatch("play");
    for (const how of ["throws", "rejects"] as const) {
      expect(await writeArchive(brokenArchives(how), ruleset, world.record, world.secret)).toBe("storageFailed");
    }
  });

  it("with no archive store (tests that want none) nothing is built and nothing fails", async () => {
    const world = await finishedMatch("play");
    expect(await writeArchive(undefined, ruleset, world.record, world.secret)).toBeNull();
  });
});

describe("criterion 3: archiving is safe to repeat", () => {
  it("writing the same match's archive twice leaves one file with equal content", async () => {
    const world = await finishedMatch("play");
    const first = await world.archives.get(MATCH);
    expect(await writeArchive(world.archives, ruleset, world.record, world.secret)).toBeNull();
    expect(await world.archives.get(MATCH)).toEqual(first);
  });
});

describe("criterion 6: the served body has exactly four fields and gives away no secret", () => {
  it("servedReplay keeps matchId, seedHash, status and frames, and nothing else", async () => {
    const world = await finishedMatch("play");
    const served = servedReplay((await world.archives.get(MATCH))!);
    expect(Object.keys(served).sort()).toEqual(["frames", "matchId", "seedHash", "status"]);
  });

  it("no seed, generator state or Contingency order in it: only hand cards, which a replay shows", async () => {
    const world = await finishedMatch("play");
    const text = JSON.stringify(servedReplay((await world.archives.get(MATCH))!));
    expect(text).not.toContain(SEED);
    for (const leak of leaksIn(text, world.secret)) expect(leak).toMatch(/^card "/);
  });
});

describe("criterion 16: replays are kept 5 days after the game ends", () => {
  it("5 days less a minute is kept; exactly 5 days is kept; 5 days plus a minute has expired", async () => {
    const { record } = await finishedMatch("resign");
    const minute = 60_000;
    expect(REPLAY_KEEP_MS).toBe(5 * 24 * 60 * minute);
    expect(replayExpired(record, record.updatedAt + REPLAY_KEEP_MS - minute)).toBe(false);
    expect(replayExpired(record, record.updatedAt + REPLAY_KEEP_MS)).toBe(false);
    expect(replayExpired(record, record.updatedAt + REPLAY_KEEP_MS + minute)).toBe(true);
  });
});

describe("criterion 5: mayReadReplay (owner's decision 1)", () => {
  it("allows LIO, SAE, a signed-in stranger and a signed-out caller with the watch link", async () => {
    const { record } = await finishedMatch("resign");
    for (const caller of ["alice", "bob", "mallory", null]) expect(mayReadReplay(caller, record)).toBe(true);
  });
});
