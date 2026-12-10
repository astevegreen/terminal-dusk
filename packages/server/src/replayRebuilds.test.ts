// The replay function's rebuilds of a missing archive: one per match at a time, a failed one kept for a few
// minutes, a stored one forgotten, and never more than a few matches kept. Plain data, a fake clock, no timers.
import type { ReplayArchive } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import type { StoredArchive } from "./archive.ts";
import { createReplayRebuilds, REBUILD_MAX_ENTRIES, REBUILD_RETRY_MS } from "./replayRebuilds.ts";

const archiveOf = (matchId: string): ReplayArchive => ({ matchId }) as unknown as ReplayArchive;

/** A build that counts its calls and gives `failure` with an archive of the match (none for `verifyFailed`). */
function builds(failure: StoredArchive["failure"] = null) {
  const calls: string[] = [];
  const build = (matchId: string) => () => {
    calls.push(matchId);
    return Promise.resolve({ archive: failure === "verifyFailed" ? null : archiveOf(matchId), failure });
  };
  return { calls, build };
}

function world() {
  let now = 1_000;
  const rebuilds = createReplayRebuilds({ now: () => now });
  return { rebuilds, later: (ms: number) => (now += ms) };
}

describe("rebuilds of a missing replay archive", () => {
  it("requests for one match while it is built share that build", async () => {
    const { rebuilds } = world();
    const { calls, build } = builds();
    const got = await Promise.all([rebuilds.run("m1", build("m1")), rebuilds.run("m1", build("m1"))]);
    expect(calls).toEqual(["m1"]);
    expect(got).toEqual([archiveOf("m1"), archiveOf("m1")]);
  });

  it("forgets a build whose archive was stored, since later requests read Storage", async () => {
    const { rebuilds } = world();
    const { calls, build } = builds(null);
    await rebuilds.run("m1", build("m1"));
    await rebuilds.run("m1", build("m1"));
    expect(calls).toEqual(["m1", "m1"]);
  });

  it("keeps a build whose store failed for 5 minutes, then builds again", async () => {
    const { rebuilds, later } = world();
    const { calls, build } = builds("storageFailed");
    expect(await rebuilds.run("m1", build("m1"))).toEqual(archiveOf("m1"));
    later(REBUILD_RETRY_MS - 1);
    expect(await rebuilds.run("m1", build("m1"))).toEqual(archiveOf("m1"));
    expect(calls).toEqual(["m1"]);
    later(1);
    await rebuilds.run("m1", build("m1"));
    expect(calls).toEqual(["m1", "m1"]);
  });

  it("keeps a build that built nothing for 5 minutes", async () => {
    const { rebuilds, later } = world();
    const { calls, build } = builds("verifyFailed");
    expect(await rebuilds.run("m1", build("m1"))).toBeNull();
    expect(await rebuilds.run("m1", build("m1"))).toBeNull();
    later(REBUILD_RETRY_MS);
    expect(await rebuilds.run("m1", build("m1"))).toBeNull();
    expect(calls).toEqual(["m1", "m1"]);
  });

  it("gives nothing for a build that throws or rejects, and builds again after 5 minutes", async () => {
    const { rebuilds, later } = world();
    let calls = 0;
    const throws = () => {
      calls += 1;
      if (calls === 1) throw new Error("engine broke");
      return Promise.reject(new Error("engine broke"));
    };
    expect(await rebuilds.run("m1", throws)).toBeNull();
    later(REBUILD_RETRY_MS);
    expect(await rebuilds.run("m1", throws)).toBeNull();
    expect(calls).toBe(2);
  });

  it("never gives one match's archive for another", async () => {
    const { rebuilds } = world();
    const { calls, build } = builds("storageFailed");
    expect(await rebuilds.run("m1", build("m1"))).toEqual(archiveOf("m1"));
    expect(await rebuilds.run("m2", build("m2"))).toEqual(archiveOf("m2"));
    expect(calls).toEqual(["m1", "m2"]);
  });

  it("a dropped build that ends late leaves the match's newer build alone", async () => {
    let now = 0;
    const rebuilds = createReplayRebuilds({ now: () => now, maxEntries: 1 });
    let finishOld: ((built: StoredArchive) => void) | undefined;
    const old = rebuilds.run("m1", () => new Promise<StoredArchive>((done) => (finishOld = done)));
    await rebuilds.run("m2", () => Promise.resolve({ archive: archiveOf("m2"), failure: "storageFailed" }));
    let newer = 0;
    const holdOpen = () => {
      newer += 1;
      return new Promise<StoredArchive>(() => undefined);
    };
    void rebuilds.run("m1", holdOpen);
    finishOld?.({ archive: archiveOf("m1"), failure: null });
    await old;
    now += 1;
    void rebuilds.run("m1", holdOpen);
    expect(newer).toBe(1);
  });

  it("keeps at most a few matches, dropping the oldest first", async () => {
    const { rebuilds } = world();
    const { calls, build } = builds("storageFailed");
    for (let i = 0; i <= REBUILD_MAX_ENTRIES; i += 1) await rebuilds.run(`m${i}`, build(`m${i}`));
    await rebuilds.run(`m${REBUILD_MAX_ENTRIES}`, build(`m${REBUILD_MAX_ENTRIES}`));
    await rebuilds.run("m0", build("m0"));
    expect(calls.filter((id) => id === "m0")).toHaveLength(2);
    expect(calls.filter((id) => id === `m${REBUILD_MAX_ENTRIES}`)).toHaveLength(1);
  });
});
