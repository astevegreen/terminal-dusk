// Which key the Edge Functions open the database with (serverKey.ts), and that no error shows a value.
import { describe, expect, it } from "vitest";
import { requiredEnv, serverKey } from "./serverKey.ts";

const env = (values: Record<string, string>) => ({ get: (name: string) => values[name] });
const thrownBy = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return String(error);
  }
  return "nothing was thrown";
};

describe("serverKey", () => {
  it("is the default key of SUPABASE_SECRET_KEYS when that is set, also beside the older key", () => {
    const keys = JSON.stringify({ other: "o", default: "new-key" });
    expect(serverKey(env({ SUPABASE_SECRET_KEYS: keys }))).toBe("new-key");
    expect(serverKey(env({ SUPABASE_SECRET_KEYS: keys, SUPABASE_SERVICE_ROLE_KEY: "old-key" }))).toBe("new-key");
  });

  it("is SUPABASE_SERVICE_ROLE_KEY when SUPABASE_SECRET_KEYS is unset or empty", () => {
    expect(serverKey(env({ SUPABASE_SERVICE_ROLE_KEY: "old-key" }))).toBe("old-key");
    expect(serverKey(env({ SUPABASE_SECRET_KEYS: "", SUPABASE_SERVICE_ROLE_KEY: "old-key" }))).toBe("old-key");
  });

  it.each([
    "K7QZ",
    '{"default":"K7QZ"',
    '"K7QZ"',
    '["K7QZ"]',
    "null",
    "{}",
    '{"other":"K7QZ"}',
    '{"default":""}',
    '{"default":" "}',
    '{"default":7}',
    '{"default":{"key":"K7QZ"}}',
  ])("throws on an unusable SUPABASE_SECRET_KEYS, without the older key and without showing a value: %s", (keys) => {
    const text = thrownBy(() => serverKey(env({ SUPABASE_SECRET_KEYS: keys, SUPABASE_SERVICE_ROLE_KEY: "old-key" })));
    expect(text).toContain("SUPABASE_SECRET_KEYS");
    expect(text).not.toContain("K7QZ");
    expect(text).not.toContain("old-key");
  });

  it("throws naming the older variable when neither is set", () => {
    expect(thrownBy(() => serverKey(env({})))).toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});

describe("requiredEnv", () => {
  it("gives a set value, and throws the variable's name for an unset or empty one", () => {
    expect(requiredEnv(env({ APP_URL: "https://x.test" }), "APP_URL")).toBe("https://x.test");
    expect(thrownBy(() => requiredEnv(env({}), "APP_URL"))).toContain("APP_URL");
    expect(thrownBy(() => requiredEnv(env({ APP_URL: "" }), "APP_URL"))).toContain("APP_URL");
  });
});
