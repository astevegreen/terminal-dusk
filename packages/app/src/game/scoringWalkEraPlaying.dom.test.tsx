// @vitest-environment happy-dom
// The era on the status strip while an era's last move still plays and then its scoring walks (playtest round 5): the
// caller already names the next era when the scoring frame comes, but the strip names the era on the screen until
// Continue. At Instant nothing plays before the walk: scoringWalkEra.dom.test.tsx.
import type { EraId, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { eraClock } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { placed, quiet, readers, screenAt, speedAt, tap, wait, yesNo } from "./movePlayer/test/moveFixture.tsx";
import { themeFor } from "./themes/eraTheme.ts";

const { screen: page, render, button } = testScreen();
const { line } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
});

const SCORING: GameEvent[] = [
  { kind: "regionScored", visibility: "public", region: "west", lio: 6, sae: 2 },
  { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
];

const inEra = (frame: Frame, era: EraId, turn: number): Frame => ({
  ...frame,
  view: { ...frame.view, public: { ...frame.view.public, era, turn, turns: 10 } },
});
const stripEra = (): string | null | undefined => page.querySelector(".strip-era .strip-long")?.textContent;
const theme = (): string | null | undefined => page.querySelector(".game")?.getAttribute("data-theme");
const wearsEra = (era: EraId): void => {
  expect(stripEra()).toBe(eraClock(era).long);
  expect(theme()).toBe(themeFor(era));
};

it("names the scored era while the last move plays, through the walk and the total, and the next era after Continue", async () => {
  const settings = speedAt("normal");
  const last = inEra({ ...quiet(), decision: null }, "era-1", 3);
  const scoring = inEra({ ...last, seq: last.seq + 1, events: [placed("sae", "e2"), ...SCORING] }, "era-2", 4);
  await render(screenAt(settings, last, { era: "era-1" }));
  await render(screenAt(settings, { ...scoring, decision: yesNo }, { era: "era-2" }));
  expect(line()).toContain("SAE placed 1 influence");
  wearsEra("era-1");
  await wait(5000);
  expect(page.querySelector('[data-testid="scoring-card"]')).not.toBeNull();
  wearsEra("era-1");
  await tap(button("Show the total") ?? null);
  expect(page.querySelector('[data-testid="scoring-total"]')).not.toBeNull();
  wearsEra("era-1");
  await tap(button("Continue") ?? null);
  wearsEra("era-2");
});
