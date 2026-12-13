// @vitest-environment happy-dom
// B21 (#1041): between the side pick and the first frame the keyboard has a place, not the page.
import { describe, expect, it } from "vitest";
import { testScreen } from "../test/screen.ts";
import { appGames } from "../appGames.ts";
import { standInAi } from "./test/standInAi.ts";
import { StartingGame, VsAiScreen } from "./VsAiScreen.tsx";

const { render, press } = testScreen();

describe("the screen while a game starts", () => {
  it("holds keyboard focus without joining the Tab order", async () => {
    await render(<StartingGame />);
    const main = document.querySelector("main");
    expect(main).not.toBeNull();
    expect(document.activeElement).toBe(main);
    expect(main?.getAttribute("tabindex")).toBe("-1");
    expect(main?.getAttribute("aria-label")).toBe("Starting the game");
  });

  it("is what VsAiScreen shows, with focus on it, when the session opens after a side is picked", async () => {
    const inner = standInAi({ hold: true });
    // The session is made in the effect that follows the first commit of the starting screen: look at focus then.
    let focusedWhenStarted: Element | null = null;
    const makeAi: typeof inner.makeAi = (...args) => {
      focusedWhenStarted ??= document.activeElement;
      return inner.makeAi(...args);
    };
    await render(
      <VsAiScreen
        clock={() => 1_700_000_000_000}
        newSeed={() => "start-seed-c3"}
        newAiSeed={() => 5}
        makeAi={makeAi}
        game={appGames.mapGame}
      />,
    );
    await press("Play as LIO");
    const starting = focusedWhenStarted as Element | null;
    expect(starting?.getAttribute("aria-label")).toBe("Starting the game");
  });
});
