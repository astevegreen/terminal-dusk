// replayLoader (#811, Part B, criteria 10, 15 and 17): the request it sends and what each reply gives.
import { describe, expect, it } from "vitest";
import type { FetchLike, FetchReply } from "../transport/remoteHttp.ts";
import { replayLoader } from "./replayHttp.ts";

const status = { kind: "over", winner: "lio", reason: "resigned" };
const good = { matchId: "m-1", seedHash: "h", status, frames: [{ seq: 0 }] };

function rig(answer: { status: number; body?: unknown } | "throw" | "unreadable") {
  const sent: { url: string; init: Parameters<FetchLike>[1] }[] = [];
  const fetch: FetchLike = (url, init) => {
    sent.push({ url, init });
    if (answer === "throw") return Promise.reject(new TypeError("offline"));
    const reply: FetchReply = {
      ok: answer !== "unreadable" && answer.status >= 200 && answer.status < 300,
      status: answer === "unreadable" ? 200 : answer.status,
      json: () => (answer === "unreadable" ? Promise.reject(new SyntaxError("bad")) : Promise.resolve(answer.body)),
    };
    return Promise.resolve(reply);
  };
  return { sent, endpoint: { url: "https://x.test", anonKey: "anon", fetch } };
}
const withToken = (t: string | null) => () => Promise.resolve(t);

describe("replayLoader's request (criterion 10)", () => {
  it("POSTs the match id to the replay function with the sign-in's token as the bearer", async () => {
    const r = rig({ status: 200, body: { recording: good } });
    await replayLoader(r.endpoint, withToken("tok"))("m-1");
    const { url, init } = r.sent[0]!;
    expect(url).toBe("https://x.test/functions/v1/replay");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ apikey: "anon", Authorization: "Bearer tok" });
    expect(JSON.parse(init.body!)).toEqual({ matchId: "m-1" });
  });

  it("sends no Authorization header when signed out, or when the token cannot be read", async () => {
    const r = rig({ status: 404 });
    await replayLoader(r.endpoint, withToken(null))("m-1");
    await replayLoader(r.endpoint, () => Promise.reject(new Error("refresh failed")))("m-1");
    expect(r.sent).toHaveLength(2);
    for (const { init } of r.sent) {
      expect(init.headers).toMatchObject({ apikey: "anon" });
      expect(init.headers).not.toHaveProperty("Authorization");
    }
  });
});

describe("replayLoader's answer (criteria 10, 15, 17)", () => {
  const load = (answer: Parameters<typeof rig>[0], matchId = "m-1") =>
    replayLoader(rig(answer).endpoint, withToken("t"))(matchId);

  it("gives the recording of a 200 reply", async () => {
    expect(await load({ status: 200, body: { recording: good } })).toEqual(good);
  });

  it("copies only the four fields, leaving out a seed, a log and anything else", async () => {
    const body = { recording: { ...good, seed: "s", log: [1], setup: {}, players: {} }, extra: 1 };
    const got = await load({ status: 200, body });
    expect(Object.keys(got as object).sort()).toEqual(["frames", "matchId", "seedHash", "status"]);
  });

  it("gives expired for 410 replayExpired", async () => {
    expect(await load({ status: 410, body: { ok: false, error: { code: "replayExpired", message: "x" } } })).toBe(
      "expired",
    );
  });

  it.each([
    ["404", { status: 404, body: { ok: false, error: { code: "matchNotFound" } } }],
    ["409", { status: 409, body: { ok: false, error: { code: "gameNotOver" } } }],
    ["a 410 that is not replayExpired", { status: 410, body: { error: { code: "other" } } }],
    ["a 500", { status: 500, body: {} }],
    ["no network", "throw"],
    ["an unreadable body", "unreadable"],
    ["a body with no recording", { status: 200, body: {} }],
    ["another match's recording", { status: 200, body: { recording: { ...good, matchId: "other" } } }],
    ["a game still active", { status: 200, body: { recording: { ...good, status: { kind: "active" } } } }],
    ["no frames", { status: 200, body: { recording: { ...good, frames: [] } } }],
    ["frames that are not a list", { status: 200, body: { recording: { ...good, frames: "x" } } }],
    ["no seedHash", { status: 200, body: { recording: { ...good, seedHash: 3 } } }],
  ] as const)("gives null for %s", async (_name, answer) => {
    expect(await load(answer as Parameters<typeof rig>[0])).toBeNull();
  });
});
