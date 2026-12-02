// submit writes the replay archive when a step ends the game (#811, criteria 1 and 2), and an archive failure never
// refuses or undoes the move.
import { describe, expect, it } from "vitest";
import { submit } from "./submit.ts";
import { handleSubmit } from "./submitHandler.ts";
import { handlerWorld, json, post } from "./test/handler.ts";
import { bodyFor, MATCH, NOW, SEED } from "./test/match.ts";
import { brokenArchives, finishedMatch, replayWorld } from "./test/replays.ts";

describe("criterion 1: submit stores the archive of the step that ends the game", () => {
  it("the finishing answer writes the archive, from the record and secret just saved", async () => {
    const world = await finishedMatch("play");
    expect(world.last).toEqual({ ok: true, value: { seq: world.record.seq, effects: expect.any(Array) } });
    const archive = (await world.archives.get(MATCH))!;
    expect(archive.frames).toHaveLength(world.secret.log.length + 1);
    expect(archive.log).toEqual(world.secret.log);
    expect(world.archives.puts).toBe(1);
  });

  it("a resignation writes the archive", async () => {
    const world = await finishedMatch("resign");
    expect(world.record.status.kind).toBe("over");
    expect((await world.archives.get(MATCH))!.frames).toHaveLength(world.secret.log.length + 1);
  });

  it("an ordinary step writes none", async () => {
    const { store, memoryArchives, deps } = replayWorld();
    const { secret } = (await store.load(MATCH))!;
    const sent = await submit(deps, { matchId: MATCH, player: "alice", body: bodyFor(0, secret, "lio"), now: NOW + 1 });
    expect(sent.ok).toBe(true);
    expect(memoryArchives.puts).toBe(0);
  });

  it("a repeated finish is refused as stale and writes nothing more", async () => {
    const world = await finishedMatch("resign");
    const again = await submit(world.deps, {
      matchId: MATCH,
      player: "alice",
      body: { resign: true },
      now: NOW + 10,
    });
    expect(again.ok).toBe(false);
    expect(world.archives.puts).toBe(1);
  });
});

describe("criterion 2: an archive failure never refuses or undoes the move", () => {
  for (const how of ["throws", "rejects"] as const) {
    it(`an archive store that ${how} leaves the finishing step saved and the outcome ok`, async () => {
      const broken = brokenArchives(how);
      const world = await finishedMatch("resign", broken);
      expect(broken.calls).toBe(1);
      expect(world.record.status.kind).toBe("over");
      expect(world.last).toEqual({ ok: true, value: { seq: 1, effects: expect.any(Array), archive: "storageFailed" } });
    });
  }

  it("the handler's reply is the same as without archiving, and it logs one line with the match id and code only", async () => {
    const world = handlerWorld();
    world.deps.archives = brokenArchives("rejects");
    const reply = await handleSubmit(world.deps, post("token-alice", { matchId: MATCH, submission: { resign: true } }));
    expect(reply.status).toBe(200);
    expect(json(reply)).toEqual({ ok: true, seq: 1 });
    expect(world.logged).toEqual([`submit match="${MATCH}" seq=1`, `submit match="${MATCH}" archive=storageFailed`]);
    expect(world.logged.join("\n")).not.toContain(SEED);
  });
});
