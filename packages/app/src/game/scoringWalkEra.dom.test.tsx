// @vitest-environment happy-dom
// An era's scoring walk wears the era being scored (owner, 2 Dec, #785): the engine has already moved on to the next
// era and its first turn when the scoring frame is sent, but until Continue the screen keeps the scored era's theme,
// its name on the status strip and its last turn. Continue shows the new era. The walk itself is in
// scoringWalk.dom.test.tsx.
import type { EraId, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eraClock, pointsOf } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";
import { themeFor } from "./themes/eraTheme.ts";

const scoring = { track: { end: 20, start: 0 }, regions: [{ region: "west", present: 2, ahead: 3, all: 5 }] };
const ERA: GameEvent[] = [
  { kind: "regionScored", visibility: "public", region: "west", lio: 6, sae: 2 },
  { kind: "scoreChanged", visibility: "public", from: 0, to: -4 },
  { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
];

/** Era 1's last turn, before its scoring. */
const lastTurn = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0, era: "era-1", turn: 3, turns: 10 };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
/** The frame that scores Era 1: the engine is already in Era 2's first turn. */
const scoringFrame = (before: Frame): Frame => ({
  ...before,
  seq: before.seq + 1,
  events: ERA,
  view: { ...before.view, public: { ...before.view.public, era: "era-2", turn: 4 } },
});

let page: HTMLElement;
let root: Root;

async function show(frame: Frame, era: EraId | null): Promise<void> {
  await act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={[]}
        era={era}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={pointsOf(fixtureRuleset)}
        onAnswer={() => {}}
        endPanels={{ onNewGame: () => {} }}
      />,
    ),
  );
}
const theme = (): string | null | undefined => page.querySelector(".game")?.getAttribute("data-theme");
const stripEra = (): string | null | undefined => page.querySelector(".strip-era .strip-long")?.textContent;
const stripTurn = (): string | null | undefined => page.querySelector(".strip-turn-long")?.textContent;
const click = async (name: string): Promise<void> => {
  const target = [...page.querySelectorAll("button")].find((b) => b.textContent === name);
  if (target === undefined) throw new Error(`no ${name} button`);
  await act(async () => target.click());
};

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

describe("an era's scoring walk wears the era being scored until Continue (#785)", () => {
  it("keeps the scored era's theme, its name and its last turn on the strip during the walk", async () => {
    // The two eras' themes differ, or this test proves nothing.
    expect(themeFor("era-1")).not.toBe(themeFor("era-2"));
    const before = lastTurn();
    await show(before, "era-1");
    await show(scoringFrame(before), "era-2");
    expect(page.querySelector('[data-testid="scoring-card"]')).not.toBeNull();
    expect(theme()).toBe(themeFor("era-1"));
    expect(stripEra()).toBe(eraClock("era-1").long);
    expect(stripTurn()).toBe("Turn 3 of 10");
    await click("Show the total");
    expect(page.querySelector('[data-testid="scoring-total"]')).not.toBeNull();
    expect(theme()).toBe(themeFor("era-1"));
    expect(stripEra()).toBe(eraClock("era-1").long);
  });

  it("shows the new era's theme, name and first turn once Continue closes the walk", async () => {
    const before = lastTurn();
    await show(before, "era-1");
    await show(scoringFrame(before), "era-2");
    await click("Show the total");
    await click("Continue");
    expect(page.querySelector('[data-testid="scoring-total"]')).toBeNull();
    expect(theme()).toBe(themeFor("era-2"));
    expect(stripEra()).toBe(eraClock("era-2").long);
    expect(stripTurn()).toBe("Turn 4 of 10");
  });

  it("keeps the scored era when the screen is given no era of its own (the frame's era only)", async () => {
    const before = lastTurn();
    await show(before, null);
    await show(scoringFrame(before), null);
    expect(theme()).toBe(themeFor("era-1"));
    expect(stripEra()).toBe(eraClock("era-1").long);
  });
});
