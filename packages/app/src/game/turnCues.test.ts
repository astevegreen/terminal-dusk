// Whose turn it is (#771): the sides to move, the thin banner's waiting line and the deadline ring's fill, from
// frames' public parts and a fixed clock.
import type { Decision, DecisionKind, GameStatus, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { DAY_MS, ringFill, sidesToMove, waitingText } from "./turnCues.ts";

const ACTIVE: GameStatus = { kind: "active" };
const OVER: GameStatus = { kind: "over", winner: "lio", reason: "score" };
const decision = (side: Side, kind: DecisionKind, group?: string): Decision => ({
  id: `d-${side}`,
  side,
  kind,
  options: {},
  ...(group === undefined ? {} : { simultaneousGroup: group }),
});
const pub = (pending: Decision[], status: GameStatus = ACTIVE) => ({ pending, status });
/** The turn's lead card, both sides at once. */
const opening = [decision("lio", "chooseCard", "g1"), decision("sae", "chooseCard", "g1")];

describe("who is to move", () => {
  it("is the one side with a pending decision", () => {
    expect(sidesToMove(pub([decision("sae", "playCardAs")]))).toEqual(["sae"]);
  });
  it("is both sides during a simultaneous pick", () => {
    expect(sidesToMove(pub(opening))).toEqual(["lio", "sae"]);
  });
  it("is no longer the viewer once it has answered its part of a simultaneous pick", () => {
    expect(sidesToMove(pub([opening[1]!]))).toEqual(["sae"]);
  });
  it("is nobody between decisions or at game over", () => {
    expect(sidesToMove(pub([]))).toEqual([]);
    expect(sidesToMove(pub([decision("lio", "playCardAs")], OVER))).toEqual([]);
  });
});

describe("the thin banner names the rival when the viewer is not to move", () => {
  it("says the rival is playing during its play, extra play or lead card", () => {
    expect(waitingText("lio", pub([decision("sae", "playCardAs")]))).toBe("SAE is playing…");
    expect(waitingText("lio", pub([decision("sae", "extraPlay")]))).toBe("SAE is playing…");
    expect(waitingText("sae", pub([decision("lio", "playCardAs")]))).toBe("LIO is playing…");
  });
  it("says it waits for the rival to decide during any other decision", () => {
    expect(waitingText("lio", pub([decision("sae", "yesNo")]))).toBe("Waiting for SAE to decide…");
    expect(waitingText("sae", pub([decision("lio", "placeInfluence")]))).toBe("Waiting for LIO to decide…");
  });
  it("names the rival still picking after the viewer's own simultaneous answer", () => {
    expect(waitingText("lio", pub([opening[1]!]))).toBe("SAE is playing…");
  });
  it("says nothing while the viewer is to move, alone or with the rival", () => {
    expect(waitingText("lio", pub([decision("lio", "playCardAs")]))).toBeNull();
    expect(waitingText("lio", pub(opening))).toBeNull();
  });
  it("says nothing with nobody to move or at game over", () => {
    expect(waitingText("lio", pub([]))).toBeNull();
    expect(waitingText("lio", pub([decision("sae", "playCardAs")], OVER))).toBeNull();
  });
  it("names the side to move for a spectator, and both deciding during a simultaneous pick", () => {
    expect(waitingText("spectator", pub([decision("lio", "playCardAs")]))).toBe("LIO is playing…");
    expect(waitingText("spectator", pub([decision("sae", "discardCards")]))).toBe("Waiting for SAE to decide…");
    expect(waitingText("spectator", pub(opening))).toBe("Both sides are deciding…");
  });
  it("says what is left to place while an era's event has a side placing (#1106)", () => {
    const placing = (side: Side, points: number) => ({
      ...pub([{ ...decision(side, "placeInfluence"), options: { points, countries: ["w1"] } }]),
      eraEvent: "x1",
    });
    expect(waitingText("lio", placing("sae", 3))).toBe("Waiting for SAE to place (3 points left)…");
    expect(waitingText("spectator", placing("lio", 1))).toBe("Waiting for LIO to place (1 point left)…");
    expect(waitingText("lio", placing("lio", 1))).toBeNull();
  });
});

describe("the deadline ring", () => {
  const at = 10 * DAY_MS;
  it("is full with the whole time left and half full half way", () => {
    expect(ringFill(at, 3, at - 3 * DAY_MS)).toBe(100);
    expect(ringFill(at, 2, at - DAY_MS)).toBe(50);
  });
  it("is empty at the deadline and past it", () => {
    expect(ringFill(at, 1, at)).toBe(0);
    expect(ringFill(at, 1, at + 5000)).toBe(0);
  });
  it("is never more than full, even with more time than the deadline length", () => {
    expect(ringFill(at, 1, at - 3 * DAY_MS)).toBe(100);
  });
  it("still shows a sliver a second before the deadline", () => {
    expect(ringFill(at, 7, at - 1000)).toBe(1);
  });
});
