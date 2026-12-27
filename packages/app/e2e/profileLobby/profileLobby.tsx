// The test page behind profileLobby.e2e.ts (#842): the real signed-in online lobby (LobbyFlow) over a fake server
// that answers My games with no games and the rating read with a made-up row. It also holds five open invites (the
// most there can be) for openInvites.e2e.ts, which can be cancelled; `?invites=failed` makes every read of them fail,
// and `?invites=old` answers as a server from before them.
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

const invitesMode = new URLSearchParams(window.location.search).get("invites");
const expiresAt = Date.UTC(2027, 0, 3, 12);
const deadline = { rule: "graceThenLoss", days: 3 };
let invites = [
  { code: "WMWMWMW2", sides: { mode: "invitee" }, deadline, expiresAt },
  { code: "ABCD2345", sides: { mode: "random" }, deadline: { rule: "defaultAnswer", days: 7 }, expiresAt },
  { code: "EFGH6789", sides: { mode: "host", hostSide: "lio" }, deadline: { rule: "lossOnTime", days: 1 }, expiresAt },
  { code: "JKLM2345", sides: { mode: "host", hostSide: "sae" }, deadline: null, expiresAt },
  { code: "NPQR6789", sides: { mode: "random" }, deadline, expiresAt },
];

/** The invite function's answer, as a status and a body. */
function inviteAnswer(sent: { action: string; code?: string }): [number, unknown] {
  if (invitesMode === "failed") return [503, {}];
  if (invitesMode === "old") return [400, { ok: false, error: { code: "illegalAnswer", message: "old" } }];
  if (sent.action === "cancel") invites = invites.filter((one) => one.code !== sent.code);
  return [200, sent.action === "list" ? { ok: true, invites } : { ok: true }];
}

const online: OnlineSetup = {
  auth: {
    url: "https://fake.supabase.test",
    anonKey: "fake",
    fetch: (url, init) => {
      const [status, body] = url.endsWith("/functions/v1/invite")
        ? inviteAnswer(JSON.parse(init.body ?? "{}") as { action: string; code?: string })
        : [200, url.includes("/rest/v1/rating?") ? [ROW] : []];
      return Promise.resolve({ ok: status === 200, status, json: () => Promise.resolve(body) });
    },
  },
  store: memoryStore(),
  platform: "web",
  copy: (text) => {
    document.body.dataset.copied = text;
  },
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
