// @vitest-environment happy-dom
// B21 (#1041): between the side pick and the first frame the keyboard has a place, not the page.
import { describe, expect, it } from "vitest";
import { testScreen } from "../test/screen.ts";
import { StartingGame } from "./VsAiScreen.tsx";

const { render } = testScreen();

describe("the screen while a game starts", () => {
  it("holds keyboard focus without joining the Tab order", async () => {
    await render(<StartingGame />);
    const main = document.querySelector("main");
    expect(main).not.toBeNull();
    expect(document.activeElement).toBe(main);
    expect(main?.getAttribute("tabindex")).toBe("-1");
    expect(main?.getAttribute("aria-label")).toBe("Starting the game");
  });
});
