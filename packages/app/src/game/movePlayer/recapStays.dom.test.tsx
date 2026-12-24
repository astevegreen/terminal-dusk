// @vitest-environment happy-dom
// When the recap of the rival's move is on the map (owner, 24 Dec 2026: it stays until tapped away or the rival moves
// again): a draw belongs to the side whose action it is for, whichever deck it came from, and a new turn's lead cards
// put last turn's recap away even when the rival's own lead leaves nothing to tell.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardName } from "../../testMode/fixture.ts";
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

describe("the recap while the rival's side of a card acts", () => {
  const spent = (side: Side, amount: number): GameEvent => ({
    kind: "pointsSpent",
    visibility: "public",
    side,
    amount,
  });
  /** `frame` with `card` in play, picked by `by`, and the programs of `sources` waiting, the last on top. */
  const during = (frame: Frame, card: string | null, by: Side, sources: string[] = []): Frame => {
    const stack = sources.map((source) => ({ kind: "program" as const, steps: [], next: 0, vars: [], source }));
    const inPlay = card === null ? { inPlay: [], inPlayBy: [] } : { inPlay: [card], inPlayBy: [by] };
    return { ...frame, view: { ...frame.view, public: { ...frame.view.public, ...inPlay, stack, playsMade: 2 } } };
  };
  const settle = (frame: Frame) => render(screenAt(speedAt("instant"), frame));

  it.each(["lio", "sae"] as const)("keeps the last true recap when %s plays the rival's card", async (viewer) => {
    const rival = other(viewer);
    const move = await withRecap(viewer);
    const kept = recap();
    const asks = { ...yesNo, side: viewer };
    const mine: GameEvent = { kind: "cardPlayed", visibility: "public", side: viewer, card: "c1", as: "points" };
    const order = during(moved(move, [mine], { ...asks, id: "order" }), "c1", viewer, ["c1"]);
    await settle(order);
    expect(recap()).toBe(kept);
    // The rival's event comes first: its points are part of the player's own play, and no move of the rival's.
    const event = during(moved(order, [spent(rival, 2)]), "c1", viewer, ["c1"]);
    await settle(event);
    expect(recap()).toBe(kept);
    await settle(during(moved(event, [placed(rival, "e2")]), "c1", viewer, ["c1"]));
    expect(recap()).toBe(kept);
    await settle(during(moved(event, [spent(viewer, 2)], { ...asks, id: "spend" }), "c1", viewer, ["c1"]));
    expect(recap()).toBe(kept);
  });

  it("names the rival's reaction that waited while the player answered another", async () => {
    const move = await withRecap("lio");
    const fired = (source: string): GameEvent => ({
      kind: "triggerFired",
      visibility: "public",
      source,
      hook: "turnEnd",
    });
    const both = [fired("c1"), fired("c2")];
    const asked = during(moved(move, both, { ...yesNo, id: "first" }), null, "lio", ["c2", "c1"]);
    await settle(asked);
    const reacts = during(moved(asked, [spent("sae", 1)]), null, "lio", ["c2"]);
    await settle(reacts);
    await settle(during(moved(reacts, [placed("sae", "e2")]), null, "lio"));
    expect(recap()).toContain(`${cardName("c2")}'s reaction: Dunmoor +1.`);
    expect(recap()).not.toContain("SAE played");
  });
});
