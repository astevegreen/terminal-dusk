// @vitest-environment happy-dom
// Deleting the account from the online lobby (#744): a success signs the player out, and My games names a deleted
// opponent. Each fails if that wiring is reverted.
import { expect, it, vi } from "vitest";
import { settle, testScreen } from "../test/screen.ts";
import { fakeTimers } from "../transport/test/remoteGame.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { memoryStore } from "../platform/storage.ts";
import { LobbyFlow } from "./OnlineScreen.tsx";
import type { SignIn } from "./signIn.ts";
import { PLAYER, TOKEN, createFakeLobby } from "./test/fakeLobby.ts";

const { screen, render, press } = testScreen();

async function openLobby(games: unknown[]) {
  const fake = createFakeLobby();
  const signOut = vi.fn(() => Promise.resolve());
  const signIn = {
    getSnapshot: () => ({ kind: "signedIn", userId: PLAYER, busy: false, refusal: null }),
    subscribe: () => () => {},
    start: () => Promise.resolve(),
    signOut,
    accessToken: () => Promise.resolve(TOKEN),
  } as unknown as SignIn;
  fake.answerNext({ status: 200, body: games });
  await render(
    <LobbyFlow
      online={{ auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} }}
      signIn={signIn}
      play={{
        clock: () => 0,
        timers: fakeTimers(),
        label: cardName,
        question: cardQuestion,
        affiliation: cardAffiliation,
      }}
      playerId={PLAYER}
      onBack={() => {}}
    />,
  );
  await settle();
  return { fake, signOut };
}

it("a deleted account signs the player out", async () => {
  const { fake, signOut } = await openLobby([]);
  fake.answerNext({ status: 200, body: [] });
  await press("My profile");
  await settle();
  fake.answerNext({ status: 200, body: { ok: true } });
  await press("Delete my account");
  expect(signOut).not.toHaveBeenCalled();
  await press("Yes, delete it for good");
  await settle();
  expect(signOut).toHaveBeenCalledOnce();
});

it("My games names a deleted opponent", async () => {
  const status = { kind: "over", winner: "lio", reason: "resigned" };
  await openLobby([{ match_id: "m-1", lio_player: PLAYER, sae_player: null, status, updated_at: 1, ranked: true }]);
  expect(screen.textContent).toContain("Game over: you won. Opponent: Deleted player");
});
