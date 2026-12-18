// The words the Mailpit stack test gives when the served function refuses its hook call.
import { expect, it } from "vitest";
import { whyHookRefused } from "./authEmail.ts";

it("a 401 names the secret that must match the served function's", () => {
  expect(whyHookRefused(401)).toMatch(/SEND_EMAIL_HOOK_SECRET.*supabase\/functions\/\.env/);
});

it("a 500 points at a missing secret, and any other status is named", () => {
  expect(whyHookRefused(500)).toContain("hold no hook secret");
  expect(whyHookRefused(503)).toContain("503");
});
