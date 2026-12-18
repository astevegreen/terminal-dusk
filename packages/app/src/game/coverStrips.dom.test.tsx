// @vitest-environment happy-dom
// The plaque covers listen for late strips only in the game, its top and bottom edges and the map's box
// (map/coverPlaques.ts). On the real game screen, every strip the watching follows sits in one of them: a future
// wrapper around a strip fails here instead of silently breaking the watching.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { unlistenedStrips } from "./map/coverPlaques.ts";
import { baseFrame, withMap } from "./test/mapFixture.ts";

let page: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

it("every strip the plaque covers watch sits where the watching listens, on the game screen", async () => {
  await act(async () =>
    root.render(
      <GameScreen
        frame={withMap(baseFrame())}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={pointsOf(fixtureRuleset)}
        onAnswer={() => {}}
        endPanels={{ onNewGame: () => {} }}
      />,
    ),
  );
  const game = page.querySelector(".game")!;
  expect(game.querySelector(".game-top, .dm-header")).not.toBeNull();
  expect(unlistenedStrips(game)).toEqual([]);
});
