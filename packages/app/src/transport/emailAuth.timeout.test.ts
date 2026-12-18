// Sign-in and token requests give up after REQUEST_TIMEOUT_MS, as the game and lobby requests do (P8): a hung Auth
// answers as the ordinary "network" refusal, and a refresh that hangs keeps the session like any other unreachable Auth.
import { describe, expect, it } from "vitest";
import { refreshSession, requestCode, sessionToken, TokenUnavailableError, verifyCode } from "./emailAuth.ts";
import type { AuthEndpoint, Session } from "./emailAuth.ts";
import { REQUEST_TIMEOUT_MS } from "./remoteHttp.ts";
import { AUTH_ANON_KEY, AUTH_URL, createFakeAuth } from "./test/fakeAuth.ts";
import { fakeTimers, settle } from "./test/remoteGame.ts";

const NOW = 5_000_000;
const NETWORK = { ok: false, error: { code: "network" } };

function hung(): { e: AuthEndpoint; timers: ReturnType<typeof fakeTimers> } {
  const timers = fakeTimers();
  return {
    timers,
    e: { url: AUTH_URL, anonKey: AUTH_ANON_KEY, fetch: () => new Promise<never>(() => undefined), timers },
  };
}

describe("Auth requests that never answer", () => {
  it.each([
    ["requestCode", (e: AuthEndpoint) => requestCode(e, "ana@example.com")],
    ["verifyCode", (e: AuthEndpoint) => verifyCode(e, "ana@example.com", "123456", NOW)],
    ["refreshSession", (e: AuthEndpoint) => refreshSession(e, "refresh-1", NOW)],
  ])("%s is refused as network once the time-out runs", async (_name, call) => {
    const { e, timers } = hung();
    const pending = call(e);
    await settle();
    expect(timers.waiting()).toEqual([REQUEST_TIMEOUT_MS]);
    timers.fire();
    expect(await pending).toEqual(NETWORK);
  });

  it("a reply that reads in time clears its timer", async () => {
    const timers = fakeTimers();
    const fake = createFakeAuth();
    const e: AuthEndpoint = { url: AUTH_URL, anonKey: AUTH_ANON_KEY, fetch: fake.fetch, timers };
    expect(await requestCode(e, "ana@example.com")).toEqual({ ok: true, value: null });
    expect(timers.waiting()).toEqual([]);
  });

  it("a reply whose body hangs is refused as network", async () => {
    const timers = fakeTimers();
    const e: AuthEndpoint = {
      url: AUTH_URL,
      anonKey: AUTH_ANON_KEY,
      timers,
      fetch: () => Promise.resolve({ ok: true, status: 200, json: () => new Promise<never>(() => undefined) }),
    };
    const pending = requestCode(e, "ana@example.com");
    await settle();
    timers.fire();
    expect(await pending).toEqual(NETWORK);
  });

  it("a hung token refresh keeps the session: the old token while it lasts, else TokenUnavailableError", async () => {
    const session = (expiresAt: number): Session => ({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt,
      userId: "u1",
    });
    const lasting = hung();
    const keeps = sessionToken(
      lasting.e,
      session(NOW + 30_000),
      () => NOW,
      () => undefined,
    );
    const first = keeps();
    await settle();
    lasting.timers.fire();
    expect(await first).toBe("access-1");

    const expired = hung();
    const fails = sessionToken(
      expired.e,
      session(NOW - 1),
      () => NOW,
      () => undefined,
    );
    const second = fails();
    const outcome = second.then(
      () => null,
      (error: unknown) => error,
    );
    await settle();
    expired.timers.fire();
    expect(await outcome).toBeInstanceOf(TokenUnavailableError);
  });
});
