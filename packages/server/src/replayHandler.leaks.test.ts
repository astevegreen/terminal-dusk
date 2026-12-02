// The replay handler gives away nothing it must not (#811, criteria 2 and 6): no reply holds the seed, the setup,
// the move log, the generator state or a Contingency order, and no log line holds those, a hand or a token.
import { leaksIn } from "@terminal-dusk/host/test/secret-leaks";
import { describe, expect, it } from "vitest";
import type { HttpReply, HttpRequest } from "./http.ts";
import { handleReplay } from "./replayHandler.ts";
import type { ReplayHandlerDeps } from "./replayHandler.ts";
import { post } from "./test/handler.ts";
import { MATCH, SEED } from "./test/match.ts";
import { brokenArchives } from "./test/replays.ts";
import { replayHandlerWorld } from "./test/replayHandler.ts";
import type { ReplayWorld } from "./test/replayHandler.ts";

const TOKENS = ["token-alice", "token-bob", "token-mallory", "token-unknown"];

/** One reply of every kind: served (stored and rebuilt), and each refusal. */
async function everyReply(world: ReplayWorld): Promise<HttpReply[]> {
  const ask = { matchId: MATCH };
  const calls: [ReplayHandlerDeps, HttpRequest][] = [
    [world.deps, post("token-alice", ask)],
    [world.deps, post("token-mallory", ask)],
    [world.deps, post(null, ask)],
    [world.deps, post("token-unknown", { matchId: "no-such-match" })],
    [{ ...world.deps, mayRead: () => false }, post("token-mallory", ask)],
    [world.deps, post("token-alice", "{nope")],
    [world.deps, { method: "GET", authorization: "Bearer token-alice", body: "" }],
    [{ ...world.deps, archives: brokenArchives("rejects") }, post("token-bob", ask)],
    [{ ...world.deps, ruleset: () => undefined, archives: brokenArchives("rejects") }, post("token-bob", ask)],
    [{ ...world.deps, now: () => world.record.updatedAt + 10 * 86_400_000 }, post("token-bob", ask)],
  ];
  const replies: HttpReply[] = [];
  for (const [deps, request] of calls) replies.push(await handleReplay(deps, request));
  return replies;
}

describe("replay handler: no reply or log line gives away the secret", () => {
  it("no reply holds the seed, the setup, the move log, the generator state or a Contingency order", async () => {
    const world = await replayHandlerWorld("play");
    const replies = await everyReply(world);
    expect(new Set(replies.map((r) => r.status))).toEqual(new Set([200, 400, 404, 405, 410, 500]));
    for (const reply of replies) {
      const text = reply.body;
      expect(text).not.toContain(SEED);
      expect(text).not.toContain(JSON.stringify(world.secret.log));
      expect(text).not.toContain(JSON.stringify(world.secret.setup));
      expect(text).not.toContain('"setup"');
      expect(text).not.toContain('"players"');
      // Hand cards show in a replay (both hands at every step); nothing else may.
      for (const leak of leaksIn(text, world.secret)) expect(leak).toMatch(/^card "/);
    }
  });

  it("a rebuilt archive's reply holds none of them either", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    const text = (await handleReplay(world.deps, post(null, { matchId: MATCH }))).body;
    expect(text).toContain('"recording"');
    expect(text).not.toContain(SEED);
    expect(text).not.toContain('"log"');
    for (const leak of leaksIn(text, world.secret)) expect(leak).toMatch(/^card "/);
  });

  it("the logger gets only match ids and codes: no token, body, state, hand or seed", async () => {
    const world = await replayHandlerWorld("play", { keep: false });
    await everyReply(world);
    const text = world.logged.join("\n");
    for (const line of world.logged) {
      expect(line).toMatch(/^replay( match="[^"\n]*")?( served| error=[A-Za-z]+| archive=[A-Za-z]+)$/);
    }
    for (const token of TOKENS) expect(text).not.toContain(token);
    expect(text).not.toContain(SEED);
    expect(leaksIn(text, world.secret)).toEqual([]);
  });
});
