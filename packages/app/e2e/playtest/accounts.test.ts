// Which servers and accounts an online round may touch (accounts.ts). It holds a key that can delete anyone.
import { afterEach, describe, expect, it, vi } from "vitest";
import { isTesterEmail, removeLeftovers, signInTester, stackForOnline } from "./accounts.ts";

const at = (url: string) => ({ url, anonKey: "anon", serviceKey: "service" });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("an online round's server", () => {
  it("is refused, before a single request, unless it is on this computer", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const url of [
      "https://abcdefgh.supabase.co",
      "https://127.0.0.1.example.com:44321",
      "https://localhost@example.com",
      "https://192.168.1.20:44321",
    ]) {
      await expect(stackForOnline(at(url))).rejects.toThrow(/only on this computer/);
      await expect(removeLeftovers(at(url))).rejects.toThrow(/only on this computer/);
      await expect(signInTester(at(url), "unused")).rejects.toThrow(/only on this computer/);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says how to start the stack when there is none", async () => {
    await expect(stackForOnline(null)).rejects.toThrow(/stack:start/);
  });
});

describe("a tester's address", () => {
  it("is told from everyone else's, however alike", () => {
    const id = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
    expect(isTesterEmail(`playtester-${id}@terminal-dusk.test`)).toBe(true);
    for (const email of [
      `playtester-${id}@example.com`,
      `playtester-${id}@terminal-dusk.test.example.com`,
      "playtester-sam@terminal-dusk.test",
      `host-${id}@terminal-dusk.test`,
      `x-playtester-${id}@terminal-dusk.test`,
    ])
      expect(isTesterEmail(email)).toBe(false);
  });
});
