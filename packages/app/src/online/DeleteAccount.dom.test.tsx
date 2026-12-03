// @vitest-environment happy-dom
// "Delete my account" on the profile screen (#744): nothing is sent until the player confirms, a success reports the
// deletion (the lobby then signs out), and a failure says so and keeps the player signed in.
import { describe, expect, it, vi } from "vitest";
import { settle, testScreen } from "../test/screen.ts";
import { ProfileScreen } from "./ProfileScreen.tsx";
import { LOBBY_URL, PLAYER, TOKEN, createFakeLobby, refusalBody } from "./test/fakeLobby.ts";

const { screen, render, button, press } = testScreen();

async function open(token: () => Promise<string | null> = () => Promise.resolve(TOKEN)) {
  const fake = createFakeLobby();
  const onDeleted = vi.fn();
  fake.answerNext({ status: 200, body: [] });
  await render(
    <ProfileScreen
      endpoint={fake.endpoint}
      accessToken={token}
      playerId={PLAYER}
      onBack={() => {}}
      onDeleted={onDeleted}
    />,
  );
  await settle();
  const posts = () => fake.requests.filter((r) => r.method === "POST");
  return { fake, onDeleted, posts };
}

describe("Delete my account", () => {
  it("asks first: the first press sends nothing and says what will happen", async () => {
    const { posts } = await open();
    await press("Delete my account");
    expect(posts()).toEqual([]);
    expect(screen.textContent).toContain("cannot be undone");
    expect(screen.textContent).toContain("resignation");
    expect(button("Delete my account")).toBeUndefined();
  });

  it("Keep my account goes back and sends nothing", async () => {
    const { posts, onDeleted } = await open();
    await press("Delete my account");
    await press("Keep my account");
    expect(button("Delete my account")).toBeDefined();
    expect(posts()).toEqual([]);
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("confirming posts once to delete-account with the player's token, then reports the deletion", async () => {
    const { fake, posts, onDeleted } = await open();
    fake.answerNext({ status: 200, body: { ok: true } });
    await press("Delete my account");
    await press("Yes, delete it for good");
    expect(posts()).toHaveLength(1);
    expect(posts()[0]).toMatchObject({ url: `${LOBBY_URL}/functions/v1/delete-account`, body: { confirm: true } });
    expect(posts()[0]!.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(onDeleted).toHaveBeenCalledOnce();
  });

  it.each([
    ["a refusal", { status: 500, body: refusalBody("storageFailed") }, "was not deleted"],
    ["a match that could not be ended", { status: 409, body: refusalBody("matchesNotEnded") }, "A game could not be"],
    ["a lost connection", "throw", "could not confirm"],
    ["a reply that can't be read", { status: 502, unreadable: true }, "could not confirm"],
    ["a sign-in the server no longer knows", { status: 401, body: refusalBody("notSignedIn") }, "no longer signed in"],
  ] as const)("%s says what is known, and lets the player try again", async (_name, answer, words) => {
    const { fake, onDeleted } = await open();
    fake.answerNext(answer);
    await press("Delete my account");
    await press("Yes, delete it for good");
    expect(screen.querySelector("[role=alert]")?.textContent).toContain(words);
    expect(screen.textContent).not.toContain(TOKEN);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(button("Yes, delete it for good")!.disabled).toBe(false);
  });

  it("a token that cannot be read sends nothing and says it did not work", async () => {
    let calls = 0;
    const { posts } = await open(() => (calls++ === 0 ? Promise.resolve(TOKEN) : Promise.reject(new Error("down"))));
    await press("Delete my account");
    await press("Yes, delete it for good");
    expect(posts()).toEqual([]);
    expect(screen.querySelector("[role=alert]")?.textContent).toContain("not deleted");
  });
});
