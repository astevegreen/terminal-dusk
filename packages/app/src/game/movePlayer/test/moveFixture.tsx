// Test helper for the move player (#885): the frames of a move, the game screen at a chosen speed with a fake clock,
// and readers for the beat line, the map's highlight and a country's numbers.
import type { AnswerValue, CountryId, Decision, GameEvent, InfluenceEntry, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { pointsOf } from "../../../displayText.ts";
import { memoryStore } from "../../../platform/storage.ts";
import type { KeyValueStore } from "../../../platform/storage.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../../../testMode/fixture.ts";
import { GameScreen } from "../../GameScreen.tsx";
import type { GameScreenProps } from "../../GameScreen.tsx";
import { before } from "../../test/scoringFixture.ts";
import { speedSettings } from "../moveSpeed.ts";
import type { MoveSpeed, SpeedSettings } from "../moveSpeed.ts";
import { MoveSpeedContext, REDUCED_MOTION } from "../SpeedControl.tsx";

export const yesNo: Decision = { id: "d7", side: "lio", kind: "yesNo", options: {} };

/** `side` placed 1 influence in `country` for 1 point. */
export const placed = (side: Side, country: CountryId): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});

/** The frame before the move: nothing waits, and Dunmoor (e2) is empty. */
export const quiet = (): Frame => before();

/** The next frame: `events`, then the viewer's `decision`, with `influence` on the map. */
export const moved = (
  from: Frame,
  events: GameEvent[],
  decision: Decision | null = null,
  influence: InfluenceEntry[] = from.view.public.influence ?? [],
): Frame => ({
  ...from,
  seq: from.seq + 1,
  events,
  decision,
  view: { ...from.view, public: { ...from.view.public, influence, pending: decision === null ? [] : [decision] } },
});

/** The app's speed setting, chosen at `speed` and kept in `store`. */
export function speedAt(speed: MoveSpeed, store: KeyValueStore = memoryStore()): SpeedSettings {
  const settings = speedSettings(store);
  settings.set(speed);
  return settings;
}

/** The game screen as the app draws it, inside its speed setting (none: a screen drawn alone). */
export const screenAt = (
  settings: SpeedSettings | null,
  frame: Frame,
  more: Partial<GameScreenProps> = {},
  onAnswer: ((value: AnswerValue) => void) | undefined = () => {},
): ReactNode => (
  <MoveSpeedContext.Provider value={settings}>
    <GameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={pointsOf(fixtureRuleset)}
      onAnswer={onAnswer}
      {...more}
    />
  </MoveSpeedContext.Provider>
);

/** Moves the fake clock on by `ms`, and waits for what React then draws. */
export const wait = async (ms: number): Promise<void> => {
  await act(() => {
    vi.advanceTimersByTime(ms);
  });
};

/** Clicks `element` as a tap would, and waits for what React then draws. */
export const tap = async (element: Element | null): Promise<void> => {
  await act(() => {
    element?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
};

/** Presses `key` on the focused element (or the page), and waits for what React then draws. */
export const press = async (key: string): Promise<void> => {
  await act(() => {
    const on = document.activeElement ?? document;
    on.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
};

/** The device asks for less motion (or not), for the rest of the test. */
export function reducedMotion(on: boolean): void {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: on && query === REDUCED_MOTION,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

/** Readers over the page the screen is drawn on. */
export function readers(page: HTMLElement) {
  return {
    /** The thin banner's line for the event playing now; null between moves. */
    line: (): string | null => page.querySelector('[data-testid="beat-line"]')?.textContent ?? null,
    skip: (): HTMLElement | null => page.querySelector('[data-testid="move-skip"]'),
    /** The countries the map highlights. */
    lit: (): string[] =>
      [...page.querySelectorAll<HTMLElement>('[data-touched="true"]')].map((marker) => marker.dataset.country ?? ""),
    /** Who leads in `country` on the map: empty, tie, lio or sae. */
    lead: (country: CountryId): string | null =>
      page.querySelector<HTMLElement>(`[data-country="${country}"]`)?.dataset.lead ?? null,
    /** The decision's choice buttons on the screen. */
    choices: (): number => page.querySelectorAll('[data-testid="decision"] button').length,
  };
}
