// The fake server and sign-in behind the home menu list screens' test pages (replays/, continue/): `?state=` picks
// `failed` (the server cannot be reached), `signedOut`, or anything else (signed in; the server answers `body`).
import { memoryStore } from "../src/platform/storage.ts";
import type { OnlineSetup } from "../src/online/OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../src/online/signIn.ts";

export const PLAYER = "11111111-2222-4333-8444-555555555555";
export const OTHER = "99999999-8888-4777-8666-555555555555";

/** The page's `?state=`, or `list`. */
export const pageState = (): string => new URLSearchParams(window.location.search).get("state") ?? "list";

export function fakeOnline(state: string, body: unknown): OnlineSetup {
  return {
    auth: {
      url: "https://fake.supabase.test",
      anonKey: "fake-anon-key",
      fetch: () =>
        state === "failed"
          ? Promise.reject(new Error("offline"))
          : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) }),
    },
    store: memoryStore(),
    platform: "web",
    copy: () => undefined,
  };
}

export function fakeSignIn(state: string): SignIn {
  const snapshot: SignInSnapshot =
    state === "signedOut"
      ? { kind: "email", busy: false, refusal: null }
      : { kind: "signedIn", userId: PLAYER, busy: false, refusal: null };
  return {
    getSnapshot: () => snapshot,
    subscribe: () => () => undefined,
    start: () => Promise.resolve(),
    sendCode: () => Promise.resolve(),
    enterCode: () => Promise.resolve(),
    resendCode: () => Promise.resolve(),
    useOtherEmail: () => undefined,
    signOut: () => Promise.resolve(),
    accessToken: () => Promise.resolve("token"),
  } satisfies SignIn;
}

/** Writes what the page opened into it, for the test to read. */
export const opened = (what: string): void => {
  document.body.dataset.opened = what;
};
