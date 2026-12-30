// @vitest-environment happy-dom
// The in-game menu's Home item (#1186): against the AI it goes straight home and the game stays saved for Continue
// game; in the tutorial it asks "Are you sure?" first; a screen with no home to go to has none.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { describe, expect, it, vi } from "vitest";
import { appGames } from "../appGames.ts";
import { memoryStore } from "../platform/storage.ts";
import { testScreen } from "../test/screen.ts";
import { TutorialScreen } from "../tutorial/TutorialScreen.tsx";
import { readSavedGame } from "../vsAi/test/readSavedGame.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { VsAiScreen } from "../vsAi/VsAiScreen.tsx";

const { screen, render, press, button } = testScreen();
const clock = (): number => 1_700_000_000_000;

const vsAi = (onHome?: () => void, store = memoryStore()) => (
  <VsAiScreen
    clock={clock}
    newSeed={() => "menu-home-seed"}
    newAiSeed={() => 4}
    makeAi={standInAi({ hold: true }).makeAi}
    game={appGames.mapGame}
    store={store}
    {...(onHome ? { onHome } : {})}
  />
);
const tutorial = (onHome: () => void) => (
  <TutorialScreen
    clock={clock}
    newSeed={() => "menu-home-seed"}
    newAiSeed={() => 4}
    makeAi={standInAi({ hold: true }).makeAi}
    lesson={TUTORIAL_LESSONS[0]!}
    onHome={onHome}
  />
);

describe("the in-game menu's Home item", () => {
  it("goes straight home in a game against the AI, which stays saved for Continue game", async () => {
    const onHome = vi.fn();
    const store = memoryStore();
    await render(vsAi(onHome, store));
    await press("Play as LIO");
    await press("Home");
    expect(screen.textContent).not.toContain("Are you sure?");
    expect(onHome).toHaveBeenCalledTimes(1);
    expect((await readSavedGame(store))?.gameSeed).toBe("menu-home-seed");
  });

  it("has no Home item before a side is picked, or when the screen has no home to go to", async () => {
    await render(vsAi(() => {}));
    expect(button("Home")).toBeUndefined();
    await press("Play as LIO");
    expect(button("Home")).toBeDefined();
    await render(<div />);
    await render(vsAi());
    await press("Play as LIO");
    expect(button("Home")).toBeUndefined();
  });

  it("asks Are you sure? in the tutorial, and goes home only on Yes", async () => {
    const onHome = vi.fn();
    await render(tutorial(onHome));
    await press("Home");
    expect(onHome).not.toHaveBeenCalled();
    expect(screen.textContent).toContain("Are you sure? This game is not saved: once you go home, it is gone.");
    await press("Stay");
    expect(onHome).not.toHaveBeenCalled();
    expect(screen.textContent).not.toContain("Are you sure?");
    await press("Home");
    await press("Yes, go home");
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("has no Resign in a game against the AI or the tutorial: only an online game has a rival to concede to", async () => {
    await render(vsAi(() => {}));
    await press("Play as LIO");
    expect(button("Home")).toBeDefined();
    expect(button("Resign")).toBeUndefined();
    expect(screen.textContent).not.toContain("Resign");
    await render(<div />);
    await render(tutorial(() => {}));
    expect(button("Home")).toBeDefined();
    expect(button("Resign")).toBeUndefined();
    expect(screen.textContent).not.toContain("Resign");
  });
});
