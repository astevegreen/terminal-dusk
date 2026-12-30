// How an online round asks the local stack to pair two ranked searches (meeting.ts): as the server's own job does.
import { afterEach, describe, expect, it, vi } from "vitest";
import { pairSearches } from "./meeting.ts";

const KEYS = { url: "http://127.0.0.1:44321", anonKey: "anon", serviceKey: "service" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pairSearches", () => {
  it("calls matchmake with the sweep secret and no key", async () => {
    const fetch = vi.fn(async () => ({ status: 200 }));
    vi.stubGlobal("fetch", fetch);
    await pairSearches(KEYS, "s-1");
    const init = { method: "POST", headers: { "x-sweep-secret": "s-1" } };
    expect(fetch.mock.calls).toEqual([["http://127.0.0.1:44321/functions/v1/matchmake", init]]);
  });

  it("says what is missing, before any request, when there is no secret", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(pairSearches(KEYS, "")).rejects.toThrow(/SWEEP_SECRET.*README/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says the status when the server refuses", async () => {
    vi.stubGlobal("fetch", async () => ({ status: 401 }));
    await expect(pairSearches(KEYS, "wrong")).rejects.toThrow(/status 401/);
  });
});
