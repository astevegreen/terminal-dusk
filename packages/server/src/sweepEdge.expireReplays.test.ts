// The expire-replays handler when it may run (#811 criterion 18, #862). Who may run it (only POST, only the service
// role key, a usable clock) is checked with the other sweeps in sweepEdge.test.ts.
import { describe, expect, it } from "vitest";
import { expireReplaysFetchHandler, handleExpireReplays } from "./sweepEdge.ts";
import { NOW } from "./test/match.ts";
import { EXPIRED_MATCH, expireReplaysWorld, SWEEP_SECRET, sweepRequest } from "./test/sweeps.ts";

const DAY = 24 * 60 * 60 * 1000;

describe("expire-replays: what the clean-up does when allowed", () => {
  it("the right key deletes the replay of a game that ended 6 days ago; the reply has counts only", async () => {
    const w = await expireReplaysWorld();
    const reply = await handleExpireReplays(w.deps, sweepRequest("POST"));
    expect(reply.status).toBe(200);
    expect(JSON.parse(reply.body)).toEqual({ results: { deleted: 1, kept: 0, noMatch: 0 } });
    expect(reply.body).not.toContain(EXPIRED_MATCH);
    expect(w.archives.has(EXPIRED_MATCH)).toBe(false);
  });

  it("a game that ended 4 days ago keeps its replay", async () => {
    const w = await expireReplaysWorld(() => NOW + 4 * DAY);
    const reply = await handleExpireReplays(w.deps, sweepRequest("POST"));
    expect(JSON.parse(reply.body)).toEqual({ results: { deleted: 0, kept: 1, noMatch: 0 } });
    expect(w.archives.has(EXPIRED_MATCH)).toBe(true);
  });

  it("logs one line with the counts and the deleted match ids, never the key", async () => {
    const w = await expireReplaysWorld();
    await handleExpireReplays(w.deps, sweepRequest("POST"));
    expect(w.lines).toEqual([`expire-replays deleted=1 kept=0 noMatch=0 matches=["${EXPIRED_MATCH}"]`]);
    expect(w.lines.join("\n")).not.toContain(SWEEP_SECRET);
  });

  it("a logger that throws does not change the reply", async () => {
    const w = await expireReplaysWorld();
    const deps = {
      ...w.deps,
      log: () => {
        throw new Error("log down");
      },
    };
    const reply = await handleExpireReplays(deps, sweepRequest("POST"));
    expect(reply.status).toBe(200);
    expect(w.archives.has(EXPIRED_MATCH)).toBe(false);
  });

  it("a failing match lookup is 500 with a fixed message, logs nothing and deletes nothing", async () => {
    const w = await expireReplaysWorld();
    const down = () => Promise.reject(new Error(`db down ${SWEEP_SECRET}`));
    const deps = { ...w.deps, ends: { ended: down, keptForOwners: down } };
    const reply = await handleExpireReplays(deps, sweepRequest("POST"));
    expect(reply.status).toBe(500);
    expect(JSON.parse(reply.body)).toEqual({
      ok: false,
      error: { code: "sweepFailed", message: "The sweep could not run." },
    });
    expect(reply.body).not.toContain(SWEEP_SECRET);
    expect(w.lines).toEqual([]);
    expect(w.archives.has(EXPIRED_MATCH)).toBe(true);
  });

  it("running it twice deletes once: the second reply counts nothing deleted", async () => {
    const w = await expireReplaysWorld();
    await handleExpireReplays(w.deps, sweepRequest("POST"));
    const again = await handleExpireReplays(w.deps, sweepRequest("POST"));
    expect(JSON.parse(again.body)).toEqual({ results: { deleted: 0, kept: 0, noMatch: 0 } });
  });

  it("the fetch handler refuses a call without the key and deletes nothing", async () => {
    const w = await expireReplaysWorld();
    const handler = expireReplaysFetchHandler(w.deps, (body: string | null, init: { status: number }) => ({
      body,
      status: init.status,
    }));
    const refused = await handler({ method: "POST", headers: { get: () => null }, text: async () => "" });
    expect(refused.status).toBe(401);
    expect(w.archives.has(EXPIRED_MATCH)).toBe(true);
  });
});
