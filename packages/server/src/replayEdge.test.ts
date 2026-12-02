// The replay Edge Function's fetch glue (#811), checked as seenEdge.test.ts checks the seen function's.
import { describe, expect, it } from "vitest";
import type { FetchRequest } from "./edge.ts";
import { replayFetchHandler } from "./replayEdge.ts";
import { MATCH } from "./test/match.ts";
import { replayHandlerWorld } from "./test/replayHandler.ts";

type Made = { body: string | null; init: { status: number; headers: Record<string, string> } };
const make = (body: string | null, init: Made["init"]): Made => ({ body, init });

const request = (method: string, headers: Record<string, string>, text: () => Promise<string>): FetchRequest => ({
  method,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  text,
});

describe("replay Edge Function glue: fetch requests to handleReplay and back", () => {
  it("passes the method, the Authorization header and the body, and keeps the 200's JSON body", async () => {
    const w = await replayHandlerWorld("resign");
    const body = JSON.stringify({ matchId: MATCH });
    const made = await replayFetchHandler(
      w.deps,
      make,
    )(request("POST", { authorization: "Bearer token-alice" }, async () => body));
    expect(made.init.status).toBe(200);
    expect(made.init.headers["Access-Control-Allow-Origin"]).toBe("*");
    expect(JSON.parse(made.body!)).toMatchObject({ recording: { matchId: MATCH } });
  });

  it("serves a call with no Authorization header (a signed-out watcher)", async () => {
    const w = await replayHandlerWorld("resign");
    const body = JSON.stringify({ matchId: MATCH });
    const made = await replayFetchHandler(w.deps, make)(request("POST", {}, async () => body));
    expect(made.init.status).toBe(200);
  });

  it("OPTIONS makes a response with a null body, as a 204 requires", async () => {
    const w = await replayHandlerWorld("resign");
    const made = await replayFetchHandler(w.deps, make)(request("OPTIONS", {}, async () => ""));
    expect(made).toEqual({ body: null, init: { status: 204, headers: expect.any(Object) } });
  });

  it("a body that cannot be read counts as empty: 400 illegalRequest", async () => {
    const w = await replayHandlerWorld("resign");
    const made = await replayFetchHandler(
      w.deps,
      make,
    )(request("POST", {}, () => Promise.reject(new Error("stream broke"))));
    expect(made.init.status).toBe(400);
    expect(JSON.parse(made.body!)).toMatchObject({ ok: false, error: { code: "illegalRequest" } });
  });
});
