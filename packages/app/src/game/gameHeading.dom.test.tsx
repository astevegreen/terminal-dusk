// @vitest-environment happy-dom
// The game screen has one top heading, drawn only for a screen reader (its heading list is otherwise empty), first in the
// screen and ahead of the region and panel headings.
import { describe, expect, it } from "vitest";
import { pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const { screen: page, render } = testScreen();

describe("the game screen's heading", () => {
  it("is one h1, visually hidden, first among the screen's headings", async () => {
    await render(
      <GameScreen
        frame={withMap(baseFrame())}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={pointsOf(fixtureRuleset)}
        rules={(card: string) => `Rules of ${card}.`}
        onAnswer={() => {}}
        endPanels={{}}
      />,
    );
    const h1s = page.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0]!.textContent).toBe("Terminal Dusk, the game");
    expect(h1s[0]!.classList.contains("sr-only")).toBe(true);
    expect(page.querySelector("h1, h2, h3")).toBe(h1s[0]);
  });
});
