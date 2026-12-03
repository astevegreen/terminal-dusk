// Test helper: the frames around an era's scoring (#785), in which the next era's first decision already waits, and a
// reader that walks the scoring card and its total to Continue.
import type { Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { expect } from "vitest";
import { baseFrame, map, withMap } from "./mapFixture.ts";

const scoring = { track: { end: 20, start: 0 }, regions: [{ region: "west", present: 2, ahead: 3, all: 5 }] };
const ERA: GameEvent[] = [
  { kind: "regionScored", visibility: "public", region: "west", lio: 6, sae: 2 },
  { kind: "scoreChanged", visibility: "public", from: 0, to: -4 },
  { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
];
export const yesNo: Decision = { id: "d", side: "lio", kind: "yesNo", options: {} };
export const menu: Decision = {
  id: "d2",
  side: "lio",
  kind: "chooseAction",
  options: { points: 1, actions: ["place", "pass"], targets: ["e2"] },
};
export type Pub = Frame["view"]["public"];

/** The frame before the scoring: nothing waits. */
export const before = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0, era: "era-1", pending: [] };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};

/** The frame that scores Era 1, with `pub` and the viewer's `decision` already the next era's. */
export const scored = (from: Frame, decision: Decision | null, pub: Partial<Pub> = {}): Frame => ({
  ...from,
  seq: from.seq + 1,
  events: ERA,
  decision,
  view: {
    ...from.view,
    public: { ...from.view.public, era: "era-2", pending: decision === null ? [] : [decision], ...pub },
  },
});

export const isWalking = (page: HTMLElement): boolean =>
  page.querySelector('[data-testid="scoring-card"], [data-testid="scoring-total"]') !== null;

/** What `read` gives on the scoring card, on the total, and after Continue. */
export async function throughWalk<T>(
  page: HTMLElement,
  press: (name: string) => Promise<void>,
  read: () => T,
): Promise<{ card: T; total: T; after: T }> {
  expect(isWalking(page)).toBe(true);
  const card = read();
  await press("Show the total");
  expect(isWalking(page)).toBe(true);
  const total = read();
  await press("Continue");
  expect(isWalking(page)).toBe(false);
  return { card, total, after: read() };
}
