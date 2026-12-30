// What a build may be given for online play: both public settings or neither, and never a server's secret key.
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveConfig } from "vite";
import { fileURLToPath } from "node:url";
import { checkOnlineSettings } from "../onlineSettings.ts";

const URL_ = "https://fake.supabase.test";
const token = (role: string): string => `e30.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.sig`;

describe("checkOnlineSettings", () => {
  it("takes both settings or neither; an unset repository variable arrives empty", () => {
    for (const key of ["sb_publishable_x", token("anon"), "fake-anon-key"]) {
      expect(() => checkOnlineSettings(URL_, key)).not.toThrow();
    }
    expect(() => checkOnlineSettings(undefined, undefined)).not.toThrow();
    expect(() => checkOnlineSettings("", "")).not.toThrow();
  });

  it("refuses one without the other, naming the missing one", () => {
    expect(() => checkOnlineSettings(URL_, "")).toThrow("VITE_SUPABASE_ANON_KEY is missing");
    expect(() => checkOnlineSettings(undefined, "sb_publishable_x")).toThrow("VITE_SUPABASE_URL is missing");
  });

  it("refuses a secret key of either kind, without showing it", () => {
    for (const key of ["sb_secret_x", " sb_secret_x", token("service_role")]) {
      for (const url of [URL_, ""]) {
        expect(() => checkOnlineSettings(url, key)).toThrow("holds a secret key");
        expect(() => checkOnlineSettings(url, key)).not.toThrow(key);
      }
    }
  });
});

describe("the web build", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  afterEach(() => vi.unstubAllEnvs());

  it("stops on a secret key", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL_);
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "sb_secret_x");
    await expect(resolveConfig({ root }, "build")).rejects.toThrow("holds a secret key");
  });

  it("goes on with both public settings", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL_);
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "sb_publishable_x");
    await expect(resolveConfig({ root }, "build")).resolves.toBeDefined();
  });
});
