// The test page behind replays.e2e.ts: the real Replays screen over a fake server and a fake sign-in, so it can be
// measured in a browser at phone and desktop sizes. `?state=` picks `list` (the default: six finished games, one a
// draw with a deleted opponent), `empty`, `failed` or `signedOut`. Watch replay writes the match id it opens into the page.
import { createRoot } from "react-dom/client";
import { memoryStore } from "../../src/platform/storage.ts";
import type { OnlineSetup } from "../../src/online/OnlineScreen.tsx";
import { ReplaysScreen } from "../../src/online/replays/ReplaysScreen.tsx";
import type { SignIn, SignInSnapshot } from "../../src/online/signIn.ts";

const PLAYER = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-8888-4777-8666-555555555555";
const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

const state = new URLSearchParams(window.location.search).get("state") ?? "list";

/** Game `n`: the player is LIO in the even ones, the third (n = 2) is a draw whose opponent deleted their account. */
const row = (n: number) => {
  const mine = n % 2 === 0;
  const other = n === 2 ? null : OTHER;
  return {
    match_id: `match-${n}`,
    lio_player: mine ? PLAYER : OTHER,
    sae_player: mine ? other : PLAYER,
    status: { kind: "over", winner: n === 2 ? null : "lio", reason: "victoryPoints" },
    updated_at: NOW - n * 19 * HOUR,
    ranked: false,
  };
};

const body = state === "empty" ? [] : [0, 1, 2, 3, 4, 5].map(row);
const online: OnlineSetup = {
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

const snapshot: SignInSnapshot =
  state === "signedOut"
    ? { kind: "email", busy: false, refusal: null }
    : { kind: "signedIn", userId: PLAYER, busy: false, refusal: null };
const signIn = {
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

const opened = (matchId: string): void => {
  document.body.dataset.opened = matchId;
};

createRoot(document.getElementById("root")!).render(
  <ReplaysScreen online={online} signIn={signIn} clock={() => NOW} onOpen={opened} onBack={() => undefined} />,
);
