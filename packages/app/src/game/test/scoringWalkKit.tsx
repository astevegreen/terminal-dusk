// What the scoring walk's screen tests share (scoringWalk.dom.test.tsx, scoringWalkFrames.dom.test.tsx): a map that two
// regions score, the frames that bring the scoring, and the game screen on a stand-in page.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { pointsOf } from "../../displayText.ts";
import { testScreen } from "../../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../../testMode/fixture.ts";
import { GameScreen } from "../GameScreen.tsx";
import type { GameScreenProps } from "../GameScreen.tsx";
import { baseFrame, map, withMap } from "./mapFixture.ts";

export const scoring = {
  track: { end: 20, start: 0 },
  regions: [
    { region: "west", present: 2, ahead: 3, all: 5 },
    { region: "east", present: 1, ahead: 2, all: 4 },
  ],
};
export const scored = (region: string, lio: number, sae: number): GameEvent => ({
  kind: "regionScored",
  visibility: "public",
  region,
  lio,
  sae,
});
export const moved = (from: number, to: number): GameEvent => ({
  kind: "scoreChanged",
  visibility: "public",
  from,
  to,
});
/** Two regions score: West for LIO, then East for SAE, and the track goes 0, -4, -1. */
export const ERA: GameEvent[] = [scored("west", 6, 2), moved(0, -4), scored("east", 1, 4), moved(-4, -1)];

export const first = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0 };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
export const after = (frame: Frame, events: GameEvent[]): Frame => ({ ...frame, seq: frame.seq + 1, events });

export const gameScreen = (frame: Frame, log: readonly string[] = [], more: Partial<GameScreenProps> = {}) => (
  <GameScreen
    frame={frame}
    log={log}
    era={null}
    label={cardName}
    question={cardQuestion}
    affiliation={cardAffiliation}
    points={pointsOf(fixtureRuleset)}
    onAnswer={() => {}}
    endPanels={{ onNewGame: () => {} }}
    {...more}
  />
);

/** Call once, at the top of a test file (testScreen). */
export function walkScreen() {
  const { screen: page, draw, render, button } = testScreen();
  const show = (frame: Frame, log: readonly string[] = []): Promise<void> => render(gameScreen(frame, log));
  const card = (): HTMLElement | null => page.querySelector('[data-testid="scoring-card"]');
  const total = (): HTMLElement | null => page.querySelector('[data-testid="scoring-total"]');
  const click = async (name: string): Promise<void> => {
    const target = button(name);
    if (target === undefined) throw new Error(`no ${name} button`);
    await act(async () => target.click());
  };
  const key = async (name: string): Promise<void> => {
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true })));
  };
  return { page, draw, render, show, card, total, button, click, key };
}
