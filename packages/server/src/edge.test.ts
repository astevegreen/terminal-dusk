// The fetch glue every client-called Edge Function shares: it reads at most MAX_BODY_BYTES of a request, refusing a
// larger one with a 413 before the handler runs, and counts an unreadable body as an empty one.
import { describe, expect, it, vi } from "vitest";
import { MAX_BODY_BYTES, readBody, serveFetch } from "./edge.ts";
import type { FetchRequest } from "./edge.ts";
import { reply } from "./http.ts";

const request = (body: string, headers: Record<string, string> = {}): FetchRequest => ({
  method: "POST",
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  text: async () => body,
});
const respond = (body: string | null, init: { status: number; headers: Record<string, string> }) => ({ body, ...init });

describe("readBody", () => {
  it("reads a body up to the limit", async () => {
    expect(await readBody(request("a".repeat(MAX_BODY_BYTES)))).toHaveLength(MAX_BODY_BYTES);
  });

  it("refuses a body over the limit", async () => {
    expect(await readBody(request("a".repeat(MAX_BODY_BYTES + 1)))).toBeNull();
  });

  it("counts the limit in UTF-8 bytes, not characters", async () => {
    expect(await readBody(request("é".repeat(MAX_BODY_BYTES / 2 + 1)))).toBeNull();
  });

  it("refuses a declared length over the limit without reading the body", async () => {
    const text = vi.fn(async () => "{}");
    const declared = { method: "POST", headers: { get: () => String(MAX_BODY_BYTES + 1) }, text };
    expect(await readBody(declared)).toBeNull();
    expect(text).not.toHaveBeenCalled();
  });

  it("goes by the body read when the declared length is not a number", async () => {
    expect(await readBody(request("{}", { "content-length": "lots" }))).toBe("{}");
    expect(await readBody(request("a".repeat(MAX_BODY_BYTES + 1), { "content-length": "lots" }))).toBeNull();
  });

  it("goes by the body read when the declared length is too small", async () => {
    expect(await readBody(request("a".repeat(MAX_BODY_BYTES + 1), { "content-length": "2" }))).toBeNull();
  });

  it("counts a body that can't be read as empty", async () => {
    const broken = { method: "POST", headers: { get: () => null }, text: () => Promise.reject(new Error("broke")) };
    expect(await readBody(broken)).toBe("");
  });

  it("takes a larger limit when the caller gives one", async () => {
    expect(await readBody(request("a".repeat(MAX_BODY_BYTES + 1)), MAX_BODY_BYTES * 2)).toHaveLength(
      MAX_BODY_BYTES + 1,
    );
  });
});

describe("serveFetch", () => {
  it("answers 413 to a body over the limit and never calls the handler", async () => {
    const handle = vi.fn(async () => reply(200, { ok: true }));
    const made = await serveFetch(handle, respond)(request("a".repeat(MAX_BODY_BYTES + 1)));
    expect(made.status).toBe(413);
    expect(JSON.parse(made.body ?? "")).toEqual({
      ok: false,
      error: { code: "tooLarge", message: "The request is too large." },
    });
    expect(handle).not.toHaveBeenCalled();
  });

  it("passes the method, the Authorization and sweep secret headers and the body to the handler", async () => {
    const handle = vi.fn(async () => reply(200, { ok: true }));
    await serveFetch(handle, respond)(request('{"a":1}', { authorization: "Bearer t" }));
    const sent = { method: "POST", authorization: "Bearer t", body: '{"a":1}' };
    expect(handle).toHaveBeenLastCalledWith({ ...sent, sweepSecret: null });
    await serveFetch(handle, respond)(request('{"a":1}', { authorization: "Bearer t", "x-sweep-secret": "s" }));
    expect(handle).toHaveBeenLastCalledWith({ ...sent, sweepSecret: "s" });
  });
});
