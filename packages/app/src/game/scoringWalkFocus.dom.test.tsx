// @vitest-environment happy-dom
// Keyboard focus when an era's scoring walk (#777) closes over a frame that already carries the human's decision
// (#851): focus goes to that decision's first choice, as it does for any new decision (decisionFocusRule.ts). And the
// Escape that skips or closes the walk does not also fold the card in play.
import type { Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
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
const yesNo: Decision = { id: "d9", side: "lio", kind: "yesNo", options: {} };
const menu: Decision = {
  id: "d2",
  side: "lio",
  kind: "chooseAction",
  options: { points: 1, actions: ["place", "pass"], targets: ["e2"] },
};

/** A frame before the era's scoring, with these cards in play. */
const first = (inPlay: string[] = []): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0, inPlay };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
/** The next frame, with `events` and the human's `decision` waiting in it. */
const next = (frame: Frame, events: GameEvent[], decision: Decision | null): Frame => ({
  ...frame,
  seq: frame.seq + 1,
  events,
  decision,
});

const { screen: page, render, press } = testScreen();
const show = (frame: Frame) =>
  render(
    <FocusingGameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={pointsOf(fixtureRuleset)}
      rules={(card) => `Rules of ${card}.`}
      onAnswer={() => {}}
    />,
  );
const card = (): Element | null => page.querySelector('[data-testid="scoring-card"]');
const total = (): Element | null => page.querySelector('[data-testid="scoring-total"]');
const firstChoice = (): HTMLElement | null =>
  page.querySelector<HTMLElement>('[data-testid="decision"] button, .game-banner button');
const key = async (name: string): Promise<void> => {
  const on = document.activeElement ?? document;
  await act(async () => on.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })));
};

describe("focus when the scoring walk closes over a waiting decision (#851)", () => {
  it("puts focus on the decision's first choice after Escape skips and Escape closes the walk", async () => {
    const start = first();
    await show(start);
    await show(next(start, ERA, yesNo));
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
    await show(start);
    await show(next(start, ERA, yesNo));
    await press("Skip to the end");
    await press("Continue");
    expect(firstChoice()).not.toBeNull();
    expect(document.activeElement).toBe(firstChoice());
  });

  it("puts focus on the first choice of a decision that became answerable only while the walk was open", async () => {
    const start = first();
    await show(start);
    const scoringFrame = next(start, ERA, null);
    await show(scoringFrame);
    // A newer frame brings the decision: the held screen has no answers, so it cannot be focused yet.
    await show(next(scoringFrame, [{ kind: "playPassed", visibility: "public", side: "sae" }], yesNo));
    expect(firstChoice()).toBeNull();
    await press("Skip to the end");
    await press("Continue");
    expect(card()).toBeNull();
    expect(firstChoice()).not.toBeNull();
    expect(document.activeElement).toBe(firstChoice());
  });
});

describe("the keyboard stays on the walk's button while a decision waits under it (#785)", () => {
  const onWalk = (): string | null | undefined => {
    const at = document.activeElement;
    return at?.closest('[data-testid="scoring-card"], [data-testid="scoring-total"]') ? at.textContent : undefined;
  };

  it("starts on the walk's button when the scoring frame carries the human's decision", async () => {
    const start = first();
    await show(start);
    await show(next(start, ERA, yesNo));
    expect(onWalk()).toBe("Next region");
    await press("Skip to the end");
    expect(onWalk()).toBe("Continue");
  });

  it("stays there when a newer frame brings the decision", async () => {
    const start = first();
    await show(start);
    const scoringFrame = next(start, ERA, null);
    await show(scoringFrame);
    await show(next(scoringFrame, [{ kind: "playPassed", visibility: "public", side: "sae" }], yesNo));
    expect(onWalk()).toBe("Next region");
  });
});

// The card in play was open under the walk until #785 (owner, 2 Dec): it waits for Continue too.
describe("the Escape that closes the walk leaves the card in play open (#851)", () => {
  it("opens the card in play once Escape closes the walk, and that Escape does not fold it", async () => {
    const start = first(["t9"]);
    await show(start);
    await show(next(start, ERA, menu));
    const open = (): Element | null => page.querySelector('[data-testid="played-card"]:not([hidden])');
    expect(card()).not.toBeNull();
    expect(open()).toBeNull();
    await key("Escape");
    expect(total()).not.toBeNull();
    expect(open()).toBeNull();
    await key("Escape");
    expect(total()).toBeNull();
    expect(open()).not.toBeNull();
    expect(page.querySelector('[data-testid="played-tab"]')).toBeNull();
  });
});
