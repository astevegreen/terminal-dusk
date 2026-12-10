// The test page behind continue.e2e.ts: the real Continue game screen over a fake server, a fake sign-in and a device
// store, so it can be measured in a browser at phone and desktop sizes. `?state=` picks `list` (the default: three
// online games waiting on the player's move, one ranked, and a saved game against the AI), `empty`, `failed` or
// `signedOut`. Open and Continue write what they open into the page.
import { createRoot } from "react-dom/client";
import { playerGames } from "../../src/App.tsx";
import { appGames } from "../../src/appGames.ts";
import { ContinueScreen } from "../../src/home/ContinueScreen.tsx";
import type { OnlineSetup } from "../../src/online/OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../../src/online/signIn.ts";
import { memoryStore } from "../../src/platform/storage.ts";
import { saveAiGame } from "../../src/vsAi/savedGame.ts";

const PLAYER = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-8888-4777-8666-555555555555";

const state = new URLSearchParams(window.location.search).get("state") ?? "list";

/** Game `n`, waiting on the player: LIO in the even ones, SAE in the odd; the first is ranked. */
const row = (n: number) => {
  const lio = n % 2 === 0;
  return {
    match_id: `match-${n}`,
    lio_player: lio ? PLAYER : OTHER,
    sae_player: lio ? OTHER : PLAYER,
    status: { kind: "active" },
    updated_at: 1000 - n,
    ranked: n === 0,
    clock: {
      rule: "lossOnTime",
      days: 3,
      deadlines: { lio: lio ? 5000 : null, sae: lio ? null : 5000 },
      graceUsed: { lio: false, sae: false },
    },
  };
};

const body = state === "list" ? [0, 1, 2].map(row) : [];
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

const opened = (what: string): void => {
  document.body.dataset.opened = what;
};

const store = memoryStore();
if (state === "list") {
  await saveAiGame(store, {
    v: 1,
    game: "futureGame",
    human: "sae",
    tier: "hard",
    gameSeed: "page-seed",
    aiSeed: 1,
    moves: [],
  });
}

createRoot(document.getElementById("root")!).render(
  <ContinueScreen
    store={store}
    online={online}
    signIn={signIn}
    games={playerGames(appGames, true)}
    onOpenOnline={opened}
    onContinueAi={(_saved, entry) => opened(entry)}
    onBack={() => undefined}
  />,
);
