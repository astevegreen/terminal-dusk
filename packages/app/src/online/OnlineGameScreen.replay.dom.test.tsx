// @vitest-environment happy-dom
// See the replay on the online game over panel (#811, Part B, criteria 11, 12 and 17): the screen asks for the
// recording once, only when the game is over, and shows See the replay only when it gets one. The game, the replay
// route and the loader are the real ones, over the fake Supabase.
import { describe, expect, it, vi } from "vitest";
import { testScreen, settle } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { ANON_KEY, URL_BASE } from "../transport/test/fakeSupabase.ts";
import { Shown } from "./OnlineGameScreen.tsx";
import type { PlaySetup } from "./OnlineGameScreen.tsx";
import { replayLoader } from "./replayHttp.ts";
import type { LoadReplay } from "./replayHttp.ts";
import { onlineRig, poll } from "./test/onlineRig.ts";
import { config } from "../transport/test/remoteGame.ts";

const { screen, render, button, press } = testScreen();
const play = { label: cardName, question: cardQuestion, affiliation: cardAffiliation } as unknown as PlaySetup;
const names = (): (string | null)[] => [...screen.querySelectorAll("button")].map((b) => b.textContent);
const asks = (r: ReturnType<typeof onlineRig>): number =>
  r.fake.requests.filter((q) => q.path === "/functions/v1/replay").length;

async function finished(mode: "on" | "expired" | "off") {
  const r = onlineRig("alice");
  await settle();
  r.fake.replayRoute(mode);
  const load = replayLoader({ url: URL_BASE, anonKey: ANON_KEY, fetch: r.fake.fetch }, () =>
    Promise.resolve("token-alice"),
  );
  const end = async (): Promise<void> => {
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
  };
  return { r, load, end };
}
const shown = (r: ReturnType<typeof onlineRig>, load: LoadReplay | undefined, key = "a") => (
  <Shown key={key} game={r.game} play={play} onBack={() => {}} matchId={config.matchId} loadReplay={load} />
);
const settleAll = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await settle();
};

describe("the online game over panel's See the replay (#811)", () => {
  it("asks for nothing while the game is being played", async () => {
    const { r, load } = await finished("on");
    await render(shown(r, load));
    await settleAll();
    expect(asks(r)).toBe(0);
    expect(names()).not.toContain("See the replay");
  });

  it("asks once when the game is over, also across redraws, then offers See the replay", async () => {
    const { r, load, end } = await finished("on");
    await render(shown(r, load));
    await end();
    await settleAll();
    expect(asks(r)).toBe(1);
    await render(shown(r, load));
    await settleAll();
    expect(asks(r)).toBe(1);
    expect(button("See the replay")).toBeDefined();
  });

  it("opens the replay screen with both hands, and Close returns to the game over panel", async () => {
    const { r, load, end } = await finished("on");
    await render(shown(r, load));
    await end();
    await settleAll();
    await press("See the replay");
    expect(screen.querySelector('nav[aria-label="Replay controls"]')).not.toBeNull();
    const hands = screen.querySelector<HTMLButtonElement>('.strip-pile[data-pile="hands"]')!;
    hands.click();
    await settle();
    const titles = [...screen.querySelectorAll(".pile-sheet-part-title")].map((t) => t.textContent);
    expect(titles.some((t) => t?.startsWith("LIO hand"))).toBe(true);
    expect(titles.some((t) => t?.startsWith("SAE hand"))).toBe(true);
    const menu = screen.querySelector<HTMLElement>(".game-menu-body")!;
    await vi.waitFor(() => expect(menu).not.toBeNull());
    [...menu.querySelectorAll("button")].find((b) => b.textContent === "Close")!.click();
    await settleAll();
    expect(screen.querySelector('nav[aria-label="Replay controls"]')).toBeNull();
    expect(button("See the replay")).toBeDefined();
  });

  it.each([
    ["the route answers 404", "off"],
    ["the replay has expired (criterion 17)", "expired"],
  ] as const)("shows no See the replay when %s", async (_name, mode) => {
    const { r, load, end } = await finished(mode);
    await render(shown(r, load));
    await end();
    await settleAll();
    expect(asks(r)).toBe(1);
    expect(names()).not.toContain("See the replay");
  });

  it("shows none when the loader rejects, or when there is no loader", async () => {
    const { r, end } = await finished("on");
    await render(shown(r, () => Promise.reject(new Error("down")), "rejects"));
    await end();
    await settleAll();
    expect(names()).not.toContain("See the replay");
    await render(shown(r, undefined, "missing"));
    await settleAll();
    expect(names()).not.toContain("See the replay");
  });
});
