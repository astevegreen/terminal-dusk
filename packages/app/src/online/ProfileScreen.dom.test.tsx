// @vitest-environment happy-dom
// "My profile" (#842): the lobby's button opens the player's own profile, which reads their rating row, and Back
// returns to the lobby. Each fails if that wiring is reverted.
import { describe, expect, it } from "vitest";
import { settle, testScreen } from "../test/screen.ts";
import { fakeTimers } from "../transport/test/remoteGame.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { memoryStore } from "../platform/storage.ts";
import { LobbyFlow } from "./OnlineScreen.tsx";
import type { OnlineSetup } from "./OnlineScreen.tsx";
import type { PlaySetup } from "./OnlineGameScreen.tsx";
import type { SignIn } from "./signIn.ts";
import { PLAYER, TOKEN, createFakeLobby } from "./test/fakeLobby.ts";

const { screen, render, button, press } = testScreen();

const signIn = {
  getSnapshot: () => ({ kind: "signedIn", userId: PLAYER, busy: false, refusal: null }),
  subscribe: () => () => {},
  start: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  accessToken: () => Promise.resolve(TOKEN),
} as unknown as SignIn;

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

async function openLobby() {
  const fake = createFakeLobby();
  const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
  const play: PlaySetup = {
    clock: () => 0,
    timers: fakeTimers(),
    label: cardName,
    question: cardQuestion,
    affiliation: cardAffiliation,
  };
  fake.answerNext({ status: 200, body: [] });
  await render(<LobbyFlow online={online} signIn={signIn} play={play} playerId={PLAYER} onBack={() => {}} />);
  await settle();
  return fake;
}

describe("My profile from the online lobby", () => {
  it("has a My profile button in the lobby", async () => {
    await openLobby();
    expect(button("My profile")).toBeDefined();
  });

  it("opens the player's own rating and record", async () => {
    const fake = await openLobby();
    fake.answerNext({ status: 200, body: [ROW] });
    await press("My profile");
    await settle();
    expect(screen.querySelector("h1")!.textContent).toBe("My profile");
    expect(screen.querySelector("[data-testid=rating]")!.textContent).toBe("Rating: 1512");
    expect(screen.querySelector("[data-testid=record-lio]")!.textContent).toBe("As LIO: 4 won, 2 lost, 1 drawn");
    const read = fake.requests.at(-1)!;
    expect(read.url).toContain("/rest/v1/rating?");
    expect(read.url).toContain(`player=eq.${PLAYER}`);
  });

  it("says Unrated for a player with no ranked game yet", async () => {
    const fake = await openLobby();
    fake.answerNext({ status: 200, body: [] });
    await press("My profile");
    await settle();
    expect(screen.querySelector("[data-testid=rating]")!.textContent).toBe("Rating: Unrated");
  });

  it("says the rating could not be read when the server fails", async () => {
    await openLobby();
    await press("My profile");
    await settle();
    expect(screen.textContent).toContain("The rating could not be read");
  });

  it("goes back to the lobby from Back", async () => {
    const fake = await openLobby();
    fake.answerNext({ status: 200, body: [ROW] });
    await press("My profile");
    await settle();
    await press("Back");
    expect(button("My profile")).toBeDefined();
    expect(screen.querySelector("h1")!.textContent).toBe("Play online");
  });
});
