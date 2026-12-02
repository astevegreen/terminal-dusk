// @vitest-environment happy-dom
// Keyboard focus when an era's scoring walk (#777) closes over a frame that already carries the human's decision
// (#851): focus goes to that decision's first choice, as it does for any new decision (decisionFocus.tsx).
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { FocusingGameScreen } from "./decisionFocus.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const scoring = {
  track: { end: 20, start: 0 },
  regions: [
    { region: "west", present: 2, ahead: 3, all: 5 },
    { region: "east", present: 1, ahead: 2, all: 4 },
  ],
};
const ERA: GameEvent[] = [
  { kind: "regionScored", visibility: "public", region: "west", lio: 6, sae: 2 },
  { kind: "scoreChanged", visibility: "public", from: 0, to: -4 },
  { kind: "regionScored", visibility: "public", region: "east", lio: 1, sae: 4 },
  { kind: "scoreChanged", visibility: "public", from: -4, to: -1 },
];

const first = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0 };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
/** The era's scoring frame, with the human's next decision already waiting in it. */
const scoringAsking = (frame: Frame): Frame => ({
  ...frame,
  seq: frame.seq + 1,
  events: ERA,
  decision: { id: "d9", side: "lio", kind: "yesNo", options: {} },
});

let page: HTMLElement;
let root: Root;
const draw = (frame: Frame) =>
  act(async () =>
    root.render(
      <FocusingGameScreen
        frame={frame}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={pointsOf(fixtureRuleset)}
        onAnswer={() => {}}
      />,
    ),
  );
const card = (): Element | null => page.querySelector('[data-testid="scoring-card"]');
const total = (): Element | null => page.querySelector('[data-testid="scoring-total"]');
const firstChoice = (): HTMLElement | null =>
  page.querySelector<HTMLElement>('[data-testid="decision"] button, .game-banner button');
const click = async (name: string): Promise<void> => {
  const target = [...page.querySelectorAll("button")].find((b) => b.textContent === name);
  if (target === undefined) throw new Error(`no ${name} button`);
  await act(async () => target.click());
};
const key = async (name: string): Promise<void> => {
  await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true })));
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

describe("focus when the scoring walk closes over a waiting decision (#851)", () => {
  it("puts focus on the decision's first choice after Escape skips and Escape closes the walk", async () => {
    const start = first();
    await draw(start);
    await draw(scoringAsking(start));
    expect(card()).not.toBeNull();
    await key("Escape");
    await key("Escape");
    expect(card()).toBeNull();
    expect(total()).toBeNull();
    expect(firstChoice()).not.toBeNull();
    expect(document.activeElement).toBe(firstChoice());
  });

  it("puts focus on the decision's first choice after Continue closes the walk", async () => {
    const start = first();
    await draw(start);
    await draw(scoringAsking(start));
    await click("Skip to the end");
    await click("Continue");
    expect(firstChoice()).not.toBeNull();
    expect(document.activeElement).toBe(firstChoice());
  });
});
