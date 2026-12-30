// The owner tools' settings: one server's address is never paired with another's key, and no message shows a value.
import { describe, expect, it } from "vitest";
import { keyHeaders, ownerTarget } from "./owner-target.mjs";

const HOSTED = "https://abcdefghijklmnopqrst.supabase.co";
const LOCAL = "http://127.0.0.1:44321";
const refusal = (env, kind = "secret") => {
  const target = ownerTarget(env, kind);
  if (!("refusal" in target)) throw new Error("the settings were accepted");
  return target.refusal;
};

describe("ownerTarget", () => {
  it("takes a hosted project's address with its secret key, the new kind before the old", () => {
    const env = { SUPABASE_URL: HOSTED, SUPABASE_SERVICE_ROLE_KEY: "old" };
    expect(ownerTarget(env, "secret")).toEqual({
      url: HOSTED,
      host: "abcdefghijklmnopqrst.supabase.co",
      key: "old",
    });
    expect(ownerTarget({ ...env, SUPABASE_SECRET_KEY: "sb_secret_new" }, "secret")).toMatchObject({
      key: "sb_secret_new",
    });
  });

  it("takes the names the local stack prints, the old key before the new", () => {
    const env = { API_URL: LOCAL, SECRET_KEY: "sb_secret_new" };
    expect(ownerTarget(env, "secret")).toEqual({ url: LOCAL, host: "127.0.0.1:44321", key: "sb_secret_new" });
    expect(ownerTarget({ ...env, SERVICE_ROLE_KEY: "old" }, "secret")).toMatchObject({ key: "old" });
  });

  it("takes the public keys for a tool that needs no more", () => {
    expect(ownerTarget({ SUPABASE_URL: HOSTED, SUPABASE_ANON_KEY: "a" }, "public")).toMatchObject({ key: "a" });
    expect(
      ownerTarget({ SUPABASE_URL: HOSTED, SUPABASE_ANON_KEY: "a", SUPABASE_PUBLISHABLE_KEY: "p" }, "public"),
    ).toMatchObject({ key: "p" });
    expect(ownerTarget({ API_URL: LOCAL, ANON_KEY: "a", PUBLISHABLE_KEY: "p" }, "public")).toMatchObject({ key: "a" });
    expect(ownerTarget({ API_URL: LOCAL, PUBLISHABLE_KEY: "p" }, "public")).toMatchObject({ key: "p" });
  });

  it.each([
    { SUPABASE_URL: HOSTED, SERVICE_ROLE_KEY: "k" },
    { SUPABASE_URL: HOSTED, SECRET_KEY: "k" },
    { API_URL: LOCAL, SUPABASE_SECRET_KEY: "k" },
    { API_URL: LOCAL, SUPABASE_SERVICE_ROLE_KEY: "k" },
    { SUPABASE_URL: HOSTED, SUPABASE_SECRET_KEY: "k", API_URL: LOCAL },
    { API_URL: LOCAL, SERVICE_ROLE_KEY: "k", SUPABASE_URL: HOSTED },
  ])("refuses a mix of the two sets: %o", (env) => {
    const words = refusal(env);
    expect(words).toContain("mix two sets of names");
    for (const name of Object.keys(env)) expect(words).toContain(name);
  });

  it("says which names to set when the address or the key is missing or empty", () => {
    expect(refusal({})).toContain("Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)");
    expect(refusal({ SUPABASE_URL: HOSTED, SUPABASE_SECRET_KEY: "" })).toContain("SUPABASE_SECRET_KEY");
    expect(refusal({ SUPABASE_SECRET_KEY: "k" })).toContain("Set SUPABASE_URL");
    expect(refusal({ API_URL: LOCAL })).toContain("Set API_URL and SERVICE_ROLE_KEY (or SECRET_KEY)");
    expect(refusal({}, "public")).toContain("SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY)");
  });

  it("refuses a key of the wrong kind", () => {
    expect(refusal({ SUPABASE_URL: HOSTED, SUPABASE_SECRET_KEY: "sb_publishable_x" })).toContain(
      "needs the secret key",
    );
    expect(refusal({ SUPABASE_URL: HOSTED, SUPABASE_ANON_KEY: "sb_secret_x" }, "public")).toContain("only the public");
  });

  it("refuses an address that is not one, and never shows a value", () => {
    const key = "sb_secret_never_shown";
    for (const address of [key, "file:///x", "https://", "abcdefghijklmnopqrst"]) {
      const words = refusal({ SUPABASE_URL: address, SUPABASE_SECRET_KEY: key });
      expect(words).toBe("SUPABASE_URL is not a web address.");
    }
  });

  it("keeps only the address's origin, so a copied path or slash does no harm", () => {
    for (const end of ["/", "//", "/rest/v1/"]) {
      expect(ownerTarget({ SUPABASE_URL: HOSTED + end, SUPABASE_SECRET_KEY: "k" }, "secret")).toMatchObject({
        url: HOSTED,
      });
    }
  });
});

describe("keyHeaders", () => {
  it("sends an old key both ways, and a new one never as a sign-in token", () => {
    expect(keyHeaders("old")).toEqual({ apikey: "old", Authorization: "Bearer old" });
    expect(keyHeaders("sb_secret_x")).toEqual({ apikey: "sb_secret_x" });
    expect(keyHeaders("sb_publishable_x")).toEqual({ apikey: "sb_publishable_x" });
  });
});
