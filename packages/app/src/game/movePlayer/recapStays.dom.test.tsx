// @vitest-environment happy-dom
// When the recap of the rival's move is on the map (owner, 24 Dec 2026: it stays until tapped away or the rival moves
// again): a draw belongs to the side whose action it is for, whichever deck it came from, and a new turn's lead cards
// put last turn's recap away even when the rival's own lead leaves nothing to tell.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { moved, placed, quiet, screenAt, speedAt, tap, wait, yesNo } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
});

const drawn = (deck: Side, value: number): GameEvent => ({
  kind: "contingencyDrawn",
  visibility: "public",
  deck,
  value,
});
const redraw: GameEvent = { kind: "abilityRedraw", visibility: "public", side: "lio", deck: "lio", setAside: 1 };
const realigned = (side: Side): GameEvent => ({
  kind: "realigned",
  visibility: "public",
  side,
  country: "e1",
  totals: { lio: 4, sae: 3 },
  loser: null,
  removed: 0,
});
/** `side`'s realignment, in which LIO's 1 is set aside and drawn again. */
const realignment = (side: Side): GameEvent[] => [
  drawn(side, side === "sae" ? 3 : 1),
  drawn(side === "sae" ? "lio" : "sae", side === "sae" ? 1 : 3),
  redraw,
  drawn("lio", 4),
  realigned(side),
];

const recap = (): string | null => page.querySelector('[data-testid="move-summary"]')?.textContent ?? null;
const line = (): string | null => page.querySelector('[data-testid="beat-line"]')?.textContent ?? null;
const as = (viewer: Side, frame: Frame): Frame => ({ ...frame, viewer });
const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** A screen for `viewer` with the recap of the rival's last move on it. */
async function withRecap(viewer: Side): Promise<Frame> {
  const start = as(viewer, quiet());
  await render(screenAt(speedAt("normal"), start));
  const move = moved(start, [placed(other(viewer), "e2")], { ...yesNo, side: viewer });
  await render(screenAt(speedAt("normal"), move));
  await tap(page.querySelector('[data-testid="move-skip"]'));
  expect(recap()).not.toBeNull();
  return move;
}

/** Plays `frame`, and says for each beat whether the recap was there. */
async function throughout(frame: Frame): Promise<boolean[]> {
  await render(screenAt(speedAt("normal"), frame));
  const there: boolean[] = [];
  let last: string | null = null;
  for (let i = 0; i < 200 && line() !== null; i++) {
    if (line() !== last) there.push(recap() !== null);
    last = line();
    await wait(50);
  }
  expect(line()).toBeNull();
  expect(there.length).toBeGreaterThan(1);
  return there;
}

describe("the recap while draws play", () => {
  it.each(["lio", "sae"] as const)("is away for the whole of the rival's realignment, for %s", async (viewer) => {
    const move = await withRecap(viewer);
    expect(new Set(await throughout(moved(move, realignment(other(viewer)))))).toEqual(new Set([false]));
  });

  it.each(["lio", "sae"] as const)("stays for the whole of the player's own realignment, for %s", async (viewer) => {
    const move = await withRecap(viewer);
    expect(new Set(await throughout(moved(move, realignment(viewer))))).toEqual(new Set([true]));
  });

  it("stays while the player's own card draws, when no event of it names a side", async () => {
    const move = await withRecap("lio");
    const played: GameEvent = { kind: "cardPlayed", visibility: "public", side: "lio", card: "c1", as: "event" };
    const mine = moved(move, [played], { ...yesNo, id: "d8" });
    await render(screenAt(speedAt("normal"), mine));
    await tap(page.querySelector('[data-testid="move-skip"]'));
    expect(new Set(await throughout(moved(mine, [drawn("sae", 2), drawn("sae", 5)])))).toEqual(new Set([true]));
  });
});

describe("the recap at a new turn", () => {
  it("goes when the new lead cards are shown, though the rival's leaves nothing to tell", async () => {
    const move = await withRecap("lio");
    const revealed: GameEvent = {
      kind: "openingRevealed",
      visibility: "public",
      picks: [
        { by: "sae", card: "c2" },
        { by: "lio", card: "c1" },
      ],
    };
    await render(screenAt(speedAt("instant"), moved(move, [revealed], { ...yesNo, id: "d9" })));
    expect(recap()).toBeNull();
    await render(screenAt(speedAt("instant"), moved(move, [placed("lio", "e2")])));
    expect(recap()).toBeNull();
  });
});
