// The recap of several of the rival's moves that no answer of the viewer's parted: each is told, in order, and nothing of
// anyone else's with them (owner, 24 Dec 2026: what the rival does through the player's own card is no move of its).
import type { GameEvent, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { receive, start } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { MoveCause } from "./moveSummary.ts";
import type { Stretch } from "./recapStretches.ts";

const NAMES: Record<string, string> = { pl: "Poland", ua: "Ukraine" };
const names = {
  country: (id: string): string => NAMES[id] ?? id,
  card: (id: string): string => id.toUpperCase(),
  era: String,
  region: String,
};
const card = (id: string, side: Side): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side,
  card: id,
  as: "points",
});
const spent = (side: Side): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount: 1 });
const placed = (side: Side, country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});
const passed: GameEvent = { kind: "playPassed", visibility: "public", side: "sae" };
const theirs = (events: GameEvent[]): Stretch => ({ events, ownPlay: false });
const own = (events: GameEvent[]): Stretch => ({ events, ownPlay: true });
/** The recap for LIO of `trail`, after the stretches `earlier`. */
const recap = (
  earlier: Stretch[],
  trail: GameEvent[],
  causes: ReadonlyMap<GameEvent, MoveCause> = new Map(),
): string[] | null => moveSummary(trail, "lio", names, false, causes, earlier);

describe("the recap of moves that no answer of the viewer's parted", () => {
  const first = theirs([card("s1", "sae"), spent("sae"), placed("sae", "pl")]);

  it("tells each in the order they happened", () => {
    expect(recap([first], [card("s2", "sae"), spent("sae"), placed("sae", "ua")])).toEqual([
      "SAE played S1 for 1 point: Poland +1.",
      "SAE played S2 for 1 point: Ukraine +1.",
    ]);
  });

  it("gives a pass a line of its own after a card's", () => {
    expect(recap([first], [passed])).toEqual(["SAE played S1 for 1 point: Poland +1.", "SAE passed."]);
  });

  it("names a card once in a line, however many of its reactions fired together", () => {
    const fired = (source: string): GameEvent => ({
      kind: "triggerFired",
      visibility: "public",
      source,
      hook: "turnEnd",
    });
    expect(recap([first], [fired("s8"), fired("s9"), fired("s9"), placed("sae", "ua")])).toEqual([
      "SAE played S1 for 1 point: Poland +1.",
      "Reactions (S8, S9): Ukraine +1.",
    ]);
    expect(recap([first], [fired("s9"), fired("s9"), placed("sae", "ua")])).toEqual([
      "SAE played S1 for 1 point: Poland +1.",
      "S9's reaction: Ukraine +1.",
    ]);
  });

  it("tells nothing of the viewer's own play between two of the rival's", () => {
    const mine = own([card("l1", "lio"), spent("lio"), placed("lio", "ua")]);
    expect(recap([first, mine], [passed])).toEqual(["SAE played S1 for 1 point: Poland +1.", "SAE passed."]);
  });

  it("stays quiet about what the rival did only through the viewer's card, however many stretches it spans", () => {
    const before = placed("sae", "pl");
    const after = placed("sae", "ua");
    const through: MoveCause = { kind: "ownCard", card: "l1" };
    const causes = new Map<GameEvent, MoveCause>([
      [before, through],
      [after, through],
    ]);
    expect(recap([theirs([before])], [after], causes)).toBeNull();
  });
});

describe("a card of the rival's that only changes influence, in the frame that ends the viewer's play", () => {
  const change: GameEvent = {
    kind: "influenceChanged",
    visibility: "public",
    side: "sae",
    country: "pl",
    change: 2,
    source: "s9",
    by: "sae",
  };
  const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "s9", hook: "cardPlayed" };
  const mine = [spent("lio"), placed("lio", "ua")];

  it("is told when a reaction made the change", () => {
    expect(moveSummary([...mine, fired, change], "lio", names, true)).toEqual([
      "S9's reaction.",
      "SAE gained 2 influence in Poland.",
    ]);
  });

  it("is still told once the rival's next play has followed it", () => {
    const next = [card("s2", "sae"), spent("sae"), placed("sae", "ua")];
    // Nothing here says which card ran, so the change stands under the plain head such a part gets.
    expect(recap([own([...mine, change])], next)).toEqual([
      "SAE's move.",
      "SAE gained 2 influence in Poland.",
      "SAE played S2 for 1 point: Ukraine +1.",
    ]);
  });
});

describe("a screen that changes sides on the same step (the developer's view)", () => {
  it("drops what was still to be told to the other side", () => {
    const opened = start(withMap(baseFrame()));
    const held = { ...opened, earlier: [theirs([placed("sae", "pl")])] };
    const same = { ...held.shown };
    const switched = { ...held.shown, viewer: held.shown.viewer === "sae" ? ("lio" as const) : ("sae" as const) };
    const options = { pace: "live", walks: false, instant: true } as const;
    expect(receive(held, same, options).earlier).toEqual(held.earlier);
    expect(receive(held, switched, options).earlier).toEqual([]);
  });
});
