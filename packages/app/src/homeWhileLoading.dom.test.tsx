// @vitest-environment happy-dom
// B61 (#1184): the home menu stays up, and usable, while a screen it opened is still being fetched; then the screen
// appears. No screen is preloaded here: Settings' file is held back until the test lets it arrive.
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { appGames } from "./appGames.ts";
import { settle, testScreen } from "./test/screen.ts";

const gate = vi.hoisted(() => {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, opened };
});
vi.mock("./settings/SettingsScreen.tsx", async (original) => {
  await gate.opened;
  return original();
});

const { screen, render, button, press } = testScreen();
const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };

describe("the home menu while a screen's file is still arriving (B61)", () => {
  it("stays up and tappable, with no words added, then the screen appears", async () => {
    await render(<App {...props} {...appGames} />);
    await settle();
    await press("Settings");
    // The file has not arrived: the menu is still on screen and its other entries still answer.
    expect(screen.querySelector("h1")?.textContent).not.toBe("Settings");
    expect(button("Settings")).toBeDefined();
    const entries = [...screen.querySelectorAll("button")];
    const play = entries.find((b) => b.textContent?.startsWith("Play against the AI"));
    expect(play).toBeDefined();
    expect(play!.disabled).toBe(false);
    expect(screen.textContent).not.toMatch(/loading/i);

    await act(async () => gate.open());
    await vi.waitFor(() => expect(screen.querySelector("h1")?.textContent).toBe("Settings"));
    expect(button("Back")).toBeDefined();
  });
});
