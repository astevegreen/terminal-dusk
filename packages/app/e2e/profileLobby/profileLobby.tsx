// The test page behind profileLobby.e2e.ts (#842): the real signed-in online lobby (LobbyFlow) over a fake server
// that answers My games with no games and the rating read with a made-up row.
import { createRoot } from "react-dom/client";
import { memoryStore } from "../../src/platform/storage.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../src/testMode/fixture.ts";
import { LobbyFlow } from "../../src/online/OnlineScreen.tsx";
import type { OnlineSetup } from "../../src/online/OnlineScreen.tsx";
import type { PlaySetup } from "../../src/online/OnlineGameScreen.tsx";
import type { SignIn } from "../../src/online/signIn.ts";
import { realTimers } from "../../src/online/timers.ts";

const PLAYER = "11111111-2222-4333-8444-555555555555";
const ROW = {
  rating: 1512.4,
  ranked_games: 4,
  lio_wins: 4,
  lio_losses: 2,
  lio_draws: 1,
  sae_wins: 3,
  sae_losses: 1,
  sae_draws: 1,
  updated_at: 5,
};

const online: OnlineSetup = {
  auth: {
    url: "https://fake.supabase.test",
    anonKey: "fake",
    fetch: (url) => {
      const body: unknown = url.includes("/rest/v1/rating?") ? [ROW] : [];
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
    },
  },
  store: memoryStore(),
  platform: "web",
  copy: () => {},
};
const play: PlaySetup = {
  clock: () => 0,
  timers: realTimers,
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
};
const signIn = {
  getSnapshot: () => ({ kind: "signedIn", userId: PLAYER, busy: false, refusal: null }),
  subscribe: () => () => {},
  start: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  accessToken: () => Promise.resolve("token"),
} as unknown as SignIn;

createRoot(document.getElementById("root")!).render(
  <LobbyFlow online={online} signIn={signIn} play={play} playerId={PLAYER} onBack={() => undefined} />,
);
