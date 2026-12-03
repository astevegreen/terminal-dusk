// @vitest-environment happy-dom
// While an era's scoring walks, the next decision waits for Continue with everything that points at it (owner, 2 Dec,
// #785): its card and answers, the card in play, the glowing countries, the choices on a hand card, the status text for
// screen readers, the side-to-move mark with its deadline ring, and the pulsing home box. The thin banner's part is in
// scoringWalkBanner.dom.test.tsx, the keyboard's in scoringWalkFocus.dom.test.tsx.
import type { AnswerValue, Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { gameOverText, pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const scoring = { track: { end: 20, start: 0 }, regions: [{ region: "west", present: 2, ahead: 3, all: 5 }] };
const ERA: GameEvent[] = [
  { kind: "regionScored", visibility: "public", region: "west", lio: 6, sae: 2 },
  { kind: "scoreChanged", visibility: "public", from: 0, to: -4 },
  { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
];
const yesNo: Decision = { id: "d", side: "lio", kind: "yesNo", options: {} };
const menu: Decision = {
  id: "d2",
  side: "lio",
  kind: "chooseAction",
  options: { points: 1, actions: ["place", "pass"], targets: ["e2"] },
};
const placing: Decision = {
  id: "d3",
  side: "lio",
  kind: "placeInfluence",
  options: { remaining: 1, countries: ["e2"] },
} as unknown as Decision;
type Pub = Frame["view"]["public"];

const before = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0, era: "era-1", pending: [] };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
/** The frame that scores Era 1, with the next era's `decision` for this viewer already waiting in it. */
const scored = (from: Frame, decision: Decision | null, pub: Partial<Pub> = {}): Frame => ({
  ...from,
  seq: from.seq + 1,
  events: ERA,
  decision,
  view: {
    ...from.view,
    public: { ...from.view.public, era: "era-2", pending: decision === null ? [] : [decision], ...pub },
  },
});

const { screen: page, render, press } = testScreen();
const show = (frame: Frame, onAnswer: (value: AnswerValue) => void = () => {}) =>
  render(
    <GameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={pointsOf(fixtureRuleset)}
      deadlines={{ lio: { at: Date.now() + 1000, days: 1 } }}
      onAnswer={onAnswer}
    />,
  );
const count = (selector: string): number => page.querySelectorAll(selector).length;
const walking = (): boolean => count('[data-testid="scoring-card"], [data-testid="scoring-total"]') > 0;

/** What `read` gives on the scoring card, on the total, and after Continue. */
async function through<T>(read: () => T): Promise<{ card: T; total: T; after: T }> {
  expect(walking()).toBe(true);
  const card = read();
  await press("Show the total");
  expect(walking()).toBe(true);
  const total = read();
  await press("Continue");
  expect(walking()).toBe(false);
  return { card, total, after: read() };
}

describe("the next decision waits for Continue while an era's scoring walks (#785)", () => {
  it("shows the decision card and its answers only after Continue, and they answer then", async () => {
    const answers: AnswerValue[] = [];
    const start = before();
    await show(start, (value) => answers.push(value));
    await show(scored(start, yesNo), (value) => answers.push(value));
    const said = await through(() => count('[data-testid="decision"] *'));
    expect(said).toMatchObject({ card: 0, total: 0 });
    expect(said.after).toBeGreaterThan(0);
    expect(answers).toEqual([]);
    await press("Yes");
    expect(answers).toHaveLength(1);
  });

  it("opens the card in play only after Continue", async () => {
    const start = before();
    await show(start);
    await show(scored(start, menu, { inPlay: ["t9"] }));
    const said = await through(() => count('[data-testid="played-card"]') + count('[data-testid="played-tab"]'));
    expect(said).toEqual({ card: 0, total: 0, after: 1 });
  });

  it("lights the countries a decision asks for only after Continue", async () => {
    const start = before();
    await show(start);
    await show(scored(start, placing));
    const said = await through(() => count(".dm-pick, .map-pick"));
    expect(said).toMatchObject({ card: 0, total: 0 });
    expect(said.after).toBeGreaterThan(0);
  });

  it("puts a play's choices on the hand's cards only after Continue", async () => {
    const base = withMap(baseFrame());
    // The test game's own opening decision asks for a card in the hand.
    expect(base.decision).not.toBeNull();
    const start = before();
    await show(start);
    await show(scored(start, base.decision));
    const said = await through(() => count('[data-testid="hand"] .lifted-choices'));
    expect(said).toMatchObject({ card: 0, total: 0 });
    expect(said.after).toBeGreaterThan(0);
  });

  it("tells a screen reader that the era is being scored, and of the decision only after Continue", async () => {
    const start = before();
    await show(start);
    await show(scored(start, yesNo));
    const said = await through(() => page.querySelector('[data-testid="status-bar"] output')!.textContent);
    expect(said).toEqual({ card: "Scoring the era", total: "Scoring the era", after: "Your decision" });
  });

  it("tells a screen reader of a finished game's result only after Continue", async () => {
    const start = before();
    await show(start);
    const status = { kind: "over", winner: "lio", reason: "trackEnd" } as const;
    await show(scored(start, null, { status }));
    const said = await through(() => page.querySelector('[data-testid="status-bar"] output')!.textContent);
    expect(said).toEqual({ card: "Scoring the era", total: "Scoring the era", after: gameOverText(status) });
  });

  it("marks the side to move, with its deadline ring and its home box, only after Continue", async () => {
    const start = before();
    await show(start);
    await show(scored(start, yesNo));
    const said = await through(() => ({
      emblem: count('.side-emblem[data-lit="true"]'),
      chip: count(".side-chip[data-to-move]"),
      ring: count(".side-ring"),
      home: count(".dm-home[data-to-move]"),
    }));
    const none = { emblem: 0, chip: 0, ring: 0, home: 0 };
    expect(said).toEqual({ card: none, total: none, after: { emblem: 1, chip: 1, ring: 1, home: 1 } });
  });

  it("says in the Details panel too that the era is being scored, and gives the decision after Continue", async () => {
    const start = before();
    await show(start);
    await show(scored(start, yesNo));
    const details = (): string => page.querySelector('[data-testid="this-game"]')!.textContent;
    const said = await through(() => ({
      scoring: details().includes("Scoring the era"),
      yours: details().includes("Your decision"),
    }));
    const held = { scoring: true, yours: false };
    expect(said).toEqual({ card: held, total: held, after: { scoring: false, yours: true } });
  });

  it("holds the same cues back from a spectator", async () => {
    const start: Frame = { ...before(), viewer: "spectator" };
    await show(start);
    await show(scored(start, null, { pending: [yesNo] }));
    const said = await through(() => ({
      status: page.querySelector('[data-testid="status-bar"] output')!.textContent,
      marks: count('.side-emblem[data-lit="true"]') + count(".side-ring") + count("[data-to-move]"),
    }));
    const held = { status: "Scoring the era", marks: 0 };
    expect(said).toEqual({ card: held, total: held, after: { status: "Game active", marks: 4 } });
  });

  it("still closes a menu left open when the scoring frame brings the player's decision, so it covers no card", async () => {
    const start = before();
    await show(start);
    const menuOpen = (): boolean => !page.querySelector<HTMLElement>(".game-menu-body")!.hidden;
    await act(async () => page.querySelector<HTMLButtonElement>(".game-menu-button")!.click());
    expect(menuOpen()).toBe(true);
    await show(scored(start, yesNo));
    expect(walking()).toBe(true);
    expect(menuOpen()).toBe(false);
  });

  it("keeps a second scoring's walk as quiet as the first", async () => {
    const start = before();
    await show(start);
    const one = scored(start, yesNo);
    await show(one);
    await show(scored(one, yesNo, { era: "era-3" }));
    await press("Show the total");
    await press("Continue");
    const said = await through(() => count('[data-testid="decision"] *') + count("[data-to-move]"));
    expect(said).toMatchObject({ card: 0, total: 0 });
    expect(said.after).toBeGreaterThan(0);
  });
});
