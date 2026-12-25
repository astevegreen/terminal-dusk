// @vitest-environment happy-dom
// New lead cards put the recap of the turn before away (#1106), also when the screen never stands still on the frame
// that shows them: the player's own frames can follow before it has played (the rival answers faster than a beat), can
// be skipped with it in one tap, or can reach the screen in the same render. A lead card of the player's that acts for
// the rival makes its reveal part of one move and what the player does next part of another.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { NOTES_TAP_GUARD_MS } from "../map/notesWatch.ts";
import { moved, placed, quiet, screenAt, speedAt, tap, wait, yesNo } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const recap = (): string | null => page.querySelector('[data-testid="move-summary"]')?.textContent ?? null;
const line = (): string | null => page.querySelector('[data-testid="beat-line"]')?.textContent ?? null;
const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");
const ask = (viewer: Side, id: string) => ({ ...yesNo, side: viewer, id });

/** The lead cards shown, `first`'s resolving first. */
const reveal = (first: Side): GameEvent => ({
  kind: "openingRevealed",
  visibility: "public",
  picks: [
    { by: first, card: "c1" },
    { by: other(first), card: "c2" },
  ],
});
const spent = (side: Side): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount: 2 });

/** Lets every waiting frame play, at its own pace. */
async function playOut(): Promise<void> {
  for (let i = 0; i < 200 && line() !== null; i++) await wait(50);
  expect(line()).toBeNull();
}

/** A screen for `viewer` with the recap of the rival's last move on it. */
async function withRecap(viewer: Side): Promise<Frame> {
  const start: Frame = { ...quiet(), viewer };
  await render(screenAt(speedAt("normal"), start));
  const move = moved(start, [placed(other(viewer), "e2")], ask(viewer, "before"));
  await render(screenAt(speedAt("normal"), move));
  await playOut();
  expect(recap()).not.toBeNull();
  return move;
}

/** The player's lead card resolves first and gives the rival points; the frame after it asks the player. */
function ownLead(from: Frame, first: GameEvent[] = [reveal(from.viewer as Side)]): [Frame, Frame] {
  const viewer = from.viewer as Side;
  const lead = moved(from, [...first, spent(other(viewer))]);
  return [lead, moved(lead, [placed(viewer, "e1")], ask(viewer, "own"))];
}

/** How the two frames can reach the screen with no stop on the first. */
const WAYS: readonly (readonly [string, (lead: Frame, asks: Frame) => Promise<void>])[] = [
  [
    "the second comes while the first plays",
    async (lead, asks) => {
      await render(screenAt(speedAt("normal"), lead));
      await render(screenAt(speedAt("normal"), asks));
      await playOut();
    },
  ],
  [
    "one tap skips both",
    async (lead, asks) => {
      await render(screenAt(speedAt("normal"), lead));
      await render(screenAt(speedAt("normal"), asks));
      await tap(page.querySelector('[data-testid="move-skip"]'));
      await wait(0);
    },
  ],
  [
    "both reach the screen in one render, at Instant",
    async (lead, asks) => {
      await render(screenAt(speedAt("instant"), asks, { recent: [lead] }));
    },
  ],
];

describe.each(["lio", "sae"] as const)("the recap when new lead cards are shown to %s", (viewer) => {
  it.each(WAYS)("goes, and stays away, when %s", async (_, show) => {
    const [lead, asks] = ownLead(await withRecap(viewer));
    await show(lead, asks);
    expect(line()).toBeNull();
    expect(recap()).toBeNull();
  });

  it.each(WAYS)("stays when no lead cards came and %s", async (_, show) => {
    const from = await withRecap(viewer);
    const kept = recap();
    const [lead, asks] = ownLead(from, []);
    await show(lead, asks);
    expect(line()).toBeNull();
    expect(recap()).toBe(kept);
  });

  it("tells an era's event between the turns, until the new lead cards", async () => {
    const happens: GameEvent = { kind: "eraEventStarted", visibility: "public", era: "era-2", event: "c1" };
    const turnEnd = moved(await withRecap(viewer), [happens], ask(viewer, "pick"));
    await render(screenAt(speedAt("normal"), turnEnd));
    await playOut();
    expect(recap()).toContain(" happens.");
    const [lead, asks] = ownLead(turnEnd);
    await render(screenAt(speedAt("instant"), asks, { recent: [lead] }));
    expect(recap()).toBeNull();
  });

  it("keeps the recap of the rival's lead card, also after Show again", async () => {
    const before = await withRecap(viewer);
    const rival = other(viewer);
    const lead = moved(before, [reveal(rival), placed(rival, "e1")], ask(viewer, "lead"));
    await render(screenAt(speedAt("normal"), lead));
    await playOut();
    const told = recap();
    expect(told).toContain("Birchmark +1");
    // Past the guard that keeps a stray tap off a note that has just appeared (#1028).
    vi.spyOn(performance, "now").mockReturnValue(performance.now() + NOTES_TAP_GUARD_MS + 1);
    await tap(page.querySelector('[aria-label="Show the move again"]'));
    expect(line()).not.toBeNull();
    await playOut();
    expect(recap()).toBe(told);
  });

  it("goes when a tap skips the lead cards and stops at a hand shown after them", async () => {
    const [lead, asks] = ownLead(await withRecap(viewer));
    const rival = other(viewer);
    const hand: GameEvent = {
      kind: "handRevealed",
      visibility: viewer,
      side: rival,
      cards: ["c3"],
      publicForm: { kind: "handRevealedHidden", visibility: "public", side: rival, cards: 1 },
    };
    await render(screenAt(speedAt("normal"), lead));
    await render(screenAt(speedAt("normal"), { ...asks, events: [hand, ...asks.events] }));
    await tap(page.querySelector('[data-testid="move-skip"]'));
    await wait(0);
    expect(line()).not.toBeNull();
    expect(recap()).toBeNull();
  });

  it("never shows a side its own move as the rival's when the developer's hot-seat view changes sides", async () => {
    const from = await withRecap(viewer);
    expect(recap()).not.toBeNull();
    // Test mode hands the same screen the same step, seen by the side whose move the recap told.
    await render(screenAt(speedAt("normal"), { ...from, viewer: other(viewer) }));
    expect(recap()).toBeNull();
    expect(page.querySelector('[aria-label="Show the move again"]')).toBeNull();
  });

  it("does not bring the old recap back when the developer's hot-seat view changes sides", async () => {
    const from = await withRecap(viewer);
    const old = recap()!;
    const [lead, asks] = ownLead(from);
    await render(screenAt(speedAt("instant"), asks, { recent: [lead] }));
    // Test mode hands the same screen the same step, seen by the other side.
    await render(screenAt(speedAt("instant"), { ...asks, viewer: other(viewer), events: asks.events }));
    expect(recap() ?? "").not.toContain(old);
  });
});
