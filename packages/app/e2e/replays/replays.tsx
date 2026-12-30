// The test page behind replays.e2e.ts: the real Replays screen over a fake server and a fake sign-in, so it can be
// measured in a browser at phone and desktop sizes. `?state=` picks `list` (the default: six finished games, one a
// draw with a deleted opponent), `empty`, `failed`, `signedOut` or `owner` (the same games, for a player who owns the Full Game). Watch replay writes the match id it opens into the page.
import { createRoot } from "react-dom/client";
import { ReplaysScreen } from "../../src/online/replays/ReplaysScreen.tsx";
import { OTHER, PLAYER, fakeOnline, fakeSignIn, opened, pageState } from "../fakeOnline.ts";

const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

const state = pageState();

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
const online = fakeOnline(state, body);
const signIn = fakeSignIn(state);

createRoot(document.getElementById("root")!).render(
  <ReplaysScreen
    online={online}
    signIn={signIn}
    clock={() => NOW}
    onOpen={opened}
    onOpenFile={(r) => opened(r.matchId)}
    owns={state === "owner"}
    onBack={() => undefined}
  />,
);
