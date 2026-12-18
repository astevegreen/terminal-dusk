// @vitest-environment happy-dom
// A screen not yet fetched (#1031) loads behind the home menu: the menu stays up, with the keyboard on the entry
// pressed, until the screen is ready, never a blank page with focus on the page (#1041). Every other App test
// fetches its screens first (#1184); this one holds Settings' file back until the test lets it arrive.
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { SettingsScreen } from "./lazyScreens.tsx";
import { testScreen } from "./test/screen.ts";

const file = vi.hoisted(() => {
  let arrive = (): void => undefined;
  const arrived = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  return { arrived, arrive: () => arrive() };
});
vi.mock("./settings/SettingsScreen.tsx", async (importOriginal) => {
  await file.arrived;
  return importOriginal();
});

const { screen, render, button } = testScreen();

describe("the home menu while a screen's file is fetched (#1041)", () => {
  it("stays up with focus on the pressed entry, then the screen replaces it once the file arrives", async () => {
    await render(<App clock={() => 0} newSeed={() => "s"} newAiSeed={() => 1} />);
    const entry = button("Settings")!;
    expect(entry).toBeDefined();
    await act(async () => {
      entry.focus();
      entry.click();
    });
    // The file has not arrived: the home menu is still drawn, and the keyboard is still on the entry.
    expect(button("Settings")).toBe(entry);
    expect(button("Tutorial")).toBeDefined();
    expect(document.activeElement).toBe(entry);
    // Not hidden: a screen that suspends outside a transition leaves the old menu mounted but display: none.
    expect(entry.closest('[style*="display: none"]')).toBeNull();
    expect(screen.querySelector("h1")?.textContent).not.toBe("Settings");

    file.arrive();
    await act(async () => SettingsScreen.preload());
    expect(screen.querySelector("h1")?.textContent).toBe("Settings");
    expect(button("Tutorial")).toBeUndefined();
  });
});
