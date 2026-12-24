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
  /** `frame` with `card` in play, picked by `by`, and the programs of `sources` waiting, the last on top; each gives points,
   *  unless it only `asks`. */
  const during = (frame: Frame, card: string | null, by: Side, sources: string[] = [], asks = false): Frame => {
    const steps = asks ? [] : [{ op: "spendPoints" as const, side: "sae" as const, amount: 1 }];
    const stack = sources.map((source) => ({ kind: "program" as const, steps, next: 0, vars: [], source }));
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

  it("tells two of the rival's reactions that waited apart, each with what it did", async () => {
    const move = await withRecap("lio");
    const asked = during(moved(move, [], { ...yesNo, id: "first" }), null, "lio", ["c3", "c2", "c1"]);
    await settle(asked);
    const second = during(moved(asked, [spent("sae", 1)]), null, "lio", ["c3", "c2"]);
    await settle(second);
    const third = during(moved(second, [placed("sae", "e2"), spent("sae", 1)]), null, "lio", ["c3"]);
    await settle(third);
    await settle(during(moved(third, [placed("sae", "e1")]), null, "lio"));
    expect(recap()).toContain(`${cardName("c2")}'s reaction: Dunmoor +1.`);
    expect(recap()).toContain(`${cardName("c3")}'s reaction: Birchmark +1.`);
  });

  /** `frame` while the lead cards resolve: `picks` still in play, the first one's program running. */
  const leading = (frame: Frame, picks: { by: Side; card: string }[], asks = false): Frame => {
    const { view } = during(
      frame,
      null,
      "lio",
      picks.slice(0, 1).map((p) => p.card),
      asks,
    );
    const inPlay = { inPlay: picks.map((p) => p.card), inPlayBy: picks.map((p) => p.by), playsMade: 0 };
    return { ...frame, view: { ...view, public: { ...view.public, ...inPlay } } };
  };
  const mine = { by: "lio" as const, card: "c1" };
  const theirs = { by: "sae" as const, card: "c2" };

  it.each([
    ["the player's first", [mine, theirs], ["e1", "e2"]],
    ["the rival's first", [theirs, mine], ["e2", "e1"]],
  ] as const)("never tells what the player's own lead card did as the rival's lead card, %s", async (_, picks, at) => {
    const reveal: GameEvent = { kind: "openingRevealed", visibility: "public", picks: [...picks] };
    const from = await withRecap("lio");
    const one = leading(moved(from, [reveal, spent("sae", 1)]), [...picks]);
    await settle(one);
    const two = leading(moved(one, [placed("sae", at[0]), spent("sae", 1)]), [picks[1]]);
    await settle(two);
    await settle(during(moved(two, [placed("sae", at[1])], { ...yesNo, id: "next" }), null, "lio"));
    // The player's card (c1) placed in Birchmark (e1), the rival's (c2) in Dunmoor (e2).
    expect(recap()).toContain(`SAE's lead card, ${cardName("c2")}: Dunmoor +1.`);
    expect(recap()).toContain(`${cardName("c1")}'s event: Birchmark +1.`);
  });

  it("names the rival's lead card on a screen opened while it resolves", async () => {
    await settle(leading(moved(quiet(), [spent("sae", 2)]), [theirs, mine]));
    expect(recap()).toContain(`SAE's lead card, ${cardName("c2")}.`);
  });

  it("keeps the recap away from the player's own play on a screen reopened in the middle of it", async () => {
    const opened = during(moved(quiet(), [spent("sae", 1)]), "c1", "lio", ["c1"]);
    await settle(opened);
    expect(recap()).toBeNull();
    await settle(during(moved(opened, [placed("sae", "e2")]), "c1", "lio", ["c1"]));
    expect(recap()).toBeNull();
  });

  it("tells the rival's next play as its own when it comes in one frame with the end of the player's", async () => {
    const from = await withRecap("lio");
    const event = during(moved(from, [spent("sae", 1)]), "c1", "lio", ["c1"]);
    await settle(event);
    const plays: GameEvent = { kind: "cardPlayed", visibility: "public", side: "sae", card: "c2", as: "points" };
    await settle(
      during(moved(event, [placed("sae", "e1"), plays, spent("sae", 2), placed("sae", "e2")]), "c2", "sae", ["c2"]),
    );
    expect(recap()).toContain(`SAE played ${cardName("c2")} for 2 points: Dunmoor +1.`);
    expect(recap()).not.toContain(`${cardName("c1")}'s event: Dunmoor`);
  });

  it("names no card for what either of two waiting reactions can have done", async () => {
    const from = await withRecap("lio");
    const asked = during(moved(from, [], { ...yesNo, id: "first" }), null, "lio", ["c2", "c1"]);
    await settle(asked);
    await settle(during(moved(asked, [spent("sae", 1), placed("sae", "e2")]), null, "lio"));
    expect(recap()).toContain("For SAE: Dunmoor +1.");
  });

  it("keeps the recap away on a screen reopened after the player's own card placed for the rival", async () => {
    const opened = during(moved(quiet(), [placed("sae", "e1")]), "c1", "lio", ["c1"]);
    await settle(opened);
    expect(recap()).toBeNull();
    await settle(during(moved(opened, [placed("sae", "e2")]), "c1", "lio", ["c1"]));
    expect(recap()).toBeNull();
  });

  it.each([
    ["the player's, after the rival's", [theirs, mine]],
    ["the rival's, after the player's", [mine, theirs]],
  ] as const)("names no card when one frame ends on a lead card that has given nothing: %s", async (_, picks) => {
    const reveal: GameEvent = { kind: "openingRevealed", visibility: "public", picks: [...picks] };
    const from = await withRecap("lio");
    const all = moved(from, [reveal, spent("sae", 1), placed("sae", "e2")], { ...yesNo, id: "asks" });
    await settle(leading(all, [picks[1]], true));
    expect(recap()).toContain("For SAE: Dunmoor +1.");
    expect(recap()).not.toContain("lead card");
  });
});
