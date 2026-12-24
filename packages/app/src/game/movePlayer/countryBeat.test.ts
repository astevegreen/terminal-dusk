// What a beat shows on its country (countryBeat.ts, #887), from events alone, on the hand-written map: e1 (stability 1,
// LIO 1, SAE 2: SAE controls it) and e2 (stability 2, empty).
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { before } from "../test/scoringFixture.ts";
import {
  cardShowsDraw,
  changeOf,
  countdownAt,
  countdownText,
  countryFx,
  drawChip,
  drawChipName,
  foldSpend,
  overlayOf,
  resultAfterMs,
  risesOf,
  spendAfter,
  withInfluence,
} from "./countryBeat.ts";

const held = before().view.public;
const placed = (country: string, cost = 1): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side: "sae",
  country,
  cost,
});
const spent = (amount: number): GameEvent => ({ kind: "pointsSpent", visibility: "public", side: "sae", amount });
const intervened = (over: Partial<Extract<GameEvent, { kind: "intervened" }>> = {}): GameEvent => ({
  kind: "intervened",
  visibility: "public",
  side: "lio",
  country: "e1",
  stability: 1,
  points: 3,
  draw: 4,
  result: 5,
  removed: 1,
  added: 1,
  ...over,
});
const drawn = (value: number): GameEvent =>
  ({ kind: "contingencyDrawn", visibility: "public", deck: "world", value }) as unknown as GameEvent;
const realigned = (over: Partial<Extract<GameEvent, { kind: "realigned" }>> = {}): GameEvent => ({
  kind: "realigned",
  visibility: "public",
  side: "lio",
  country: "e1",
  totals: { lio: 5, sae: 3 },
  loser: "sae",
  removed: 2,
  ...over,
});

describe("the change an event makes to its country", () => {
  it("a placement adds 1 for its side, shown as +1 in that side's colour", () => {
    expect(changeOf(placed("e2"))?.by).toEqual({ lio: 0, sae: 1 });
    expect(risesOf(placed("e2"))).toEqual([{ side: "sae", text: "+1" }]);
  });

  it("a card's fixed change adds or removes its amount for the side whose influence it is", () => {
    const changed = (change: number): GameEvent => ({
      kind: "influenceChanged",
      visibility: "public",
      side: "lio",
      country: "e1",
      change,
      source: "s4",
      by: "sae",
    });
    expect(changeOf(changed(2))).toEqual({ country: "e1", by: { lio: 2, sae: 0 } });
    expect(risesOf(changed(-1))).toEqual([{ side: "lio", text: "-1" }]);
  });

  it("an intervention takes the removed influence off the rival and puts the added on its own side", () => {
    expect(changeOf(intervened())?.by).toEqual({ lio: 1, sae: -1 });
    expect(risesOf(intervened())).toEqual([
      { side: "lio", text: "+1" },
      { side: "sae", text: "-1" },
    ]);
  });

  it("an intervention that changes nothing raises nothing", () => {
    expect(risesOf(intervened({ result: 0, removed: 0, added: 0 }))).toEqual([]);
  });

  it("a realignment takes the removed influence off the loser, and a tie changes nothing", () => {
    expect(changeOf(realigned())?.by).toEqual({ lio: 0, sae: -2 });
    expect(risesOf(realigned({ loser: null, removed: 0 }))).toEqual([]);
  });

  it("an event that changes no influence has no change", () => {
    expect(changeOf(spent(3))).toBeNull();
  });
});

describe("the numbers on the held frame", () => {
  it("each event's change is added as its beat comes, and the held frame itself is left alone", () => {
    const events = [placed("e2"), placed("e2"), placed("e1")];
    const numbers = (last: number) => {
      const shown = withInfluence(held, overlayOf(events, last));
      return ["e2", "e1"].map((c) => shown.influence?.find((e) => e.country === c)).map((e) => e && [e.lio, e.sae]);
    };
    expect(numbers(-1)).toEqual([undefined, [1, 2]]);
    expect(numbers(0)).toEqual([
      [0, 1],
      [1, 2],
    ]);
    expect(numbers(1)).toEqual([
      [0, 2],
      [1, 2],
    ]);
    expect(numbers(2)).toEqual([
      [0, 2],
      [1, 3],
    ]);
    expect(held.influence?.some((e) => e.country === "e2")).toBe(false);
  });

  it("never goes below 0", () => {
    const shown = withInfluence(held, overlayOf([realigned({ removed: 5 })], 0));
    expect(shown.influence?.find((e) => e.country === "e1")?.sae).toBe(0);
  });
});

describe("the colour bar sweeps when an event changes control", () => {
  it("LIO's intervention in e1 takes it from SAE: the bar sweeps from SAE's colour, and the numbers tick", () => {
    const fx = countryFx(7, held, [intervened()], 0, true)!;
    expect(fx.sweepFrom).toBe("sae");
    expect(fx.ticked).toEqual(["lio", "sae"]);
  });

  it("an event that leaves control as it was does not sweep", () => {
    expect(countryFx(7, held, [placed("e1")], 0, true)!.sweepFrom).toBeNull();
  });

  it("before the result lands, nothing has risen, ticked or swept, and the draw shows", () => {
    const fx = countryFx(7, held, [intervened()], 0, false)!;
    expect([fx.rises, fx.ticked, fx.sweepFrom, fx.chip]).toEqual([[], [], null, "4"]);
  });

  it("an event with no influence change has no effect on a country", () => {
    expect(countryFx(7, held, [spent(3)], 0, true)).toBeNull();
  });
});

describe("the draw shows beside the country before the result", () => {
  it("an intervention shows its draw, and says so when the tech race's step adds 1", () => {
    expect(drawChip(intervened())).toBe("4");
    expect(drawChip(intervened({ tech: 1 }))).toBe("4 + 1 tech");
    expect(drawChipName(intervened())).toBe("Contingency draw 4");
    expect(drawChipName(intervened({ tech: 1 }))).toBe("Contingency draw 4, plus 1 tech");
    expect(drawChipName(realigned())).toBeNull();
  });

  it("a realignment shows both totals", () => {
    expect(drawChip(realigned())).toBe("LIO 5 v SAE 3");
  });

  it("a placement has no draw and its result lands at once; a draw's result lands 40% into the beat", () => {
    expect(drawChip(placed("e2"))).toBeNull();
    expect(resultAfterMs(placed("e2"), 700)).toBe(0);
    expect(resultAfterMs(intervened(), 700)).toBe(280);
  });
});

describe("the points count down on the banner", () => {
  const move = [spent(3), placed("e2"), placed("e1", 2)];
  const text = (index: number, before = null as ReturnType<typeof foldSpend>) => {
    const count = countdownAt(before, move, index);
    return count === null ? null : countdownText(count);
  };

  it("counts each placement against the points spent", () => {
    expect(text(0)).toBe("SAE: 3 points, 3 left");
    expect(text(1)).toBe("SAE: 3 points, 2 left");
    expect(text(2)).toBe("SAE: 3 points, 0 left");
  });

  it("goes on across frames: the spending started in an earlier frame", () => {
    const earlier = foldSpend(null, [spent(3), placed("e2")]);
    expect(countdownAt(earlier, [placed("e1")], 0)).toEqual({ side: "sae", amount: 3, left: 1 });
  });

  it("an intervention takes all the points left, and a realignment attempt one", () => {
    expect(foldSpend(null, [spent(3), intervened({ side: "sae" })])?.left).toBe(0);
    expect(foldSpend(null, [spent(3), realigned({ side: "sae" })])?.left).toBe(2);
  });

  it("shows nothing once the points are spent, or for an event that spends none", () => {
    expect(countdownAt(foldSpend(null, move), [placed("e2")], 0)).toBeNull();
    expect(countdownAt(null, [placed("e2")], 0)).toBeNull();
    expect(countdownAt(null, [{ kind: "playPassed", visibility: "public", side: "sae" }], 0)).toBeNull();
  });

  it("another side's placement is no part of the points a side is spending", () => {
    const lio = { ...placed("e2"), side: "lio" } as GameEvent;
    expect(foldSpend(foldSpend(null, [spent(3)]), [lio])?.left).toBe(3);
    expect(countdownAt(foldSpend(null, [spent(3)]), [lio], 0)).toBeNull();
    expect(spendAfter({ side: "sae", amount: 3, left: 3 }, lio)).toEqual({ side: "sae", amount: 3, left: 3 });
  });

  it("says 1 point for one", () => {
    expect(countdownText({ side: "lio", amount: 1, left: 1 })).toBe("LIO: 1 point, 1 left");
  });
});

describe("the Contingency draw card and the chip do not show the same draw twice (#907, #903)", () => {
  it("an intervention right after a Contingency draw of its number has no chip, and its result lands at once", () => {
    const events = [drawn(4), intervened()];
    expect(cardShowsDraw(events, 1)).toBe(true);
    expect(drawChip(intervened(), true)).toBeNull();
    expect(drawChipName(intervened(), true)).toBeNull();
    expect(resultAfterMs(intervened(), 700, true)).toBe(0);
    expect(countryFx(7, held, events, 1, false)!.chip).toBeNull();
    expect(countryFx(7, held, events, 1, false)!.chipName).toBeNull();
  });

  it("a reshuffle between the draw and the intervention does not break the pairing", () => {
    const reshuffled = {
      kind: "contingencyDeckReshuffled",
      visibility: "public",
      deck: "world",
    } as unknown as GameEvent;
    expect(cardShowsDraw([drawn(4), reshuffled, intervened()], 2)).toBe(true);
  });

  it("an intervention with no draw before it, or one of another number, keeps its chip", () => {
    expect(cardShowsDraw([intervened()], 0)).toBe(false);
    expect(cardShowsDraw([drawn(2), intervened()], 1)).toBe(false);
    expect(countryFx(7, held, [intervened()], 0, false)!.chip).toBe("4");
  });

  it("a realignment keeps its chip even after a draw", () => {
    expect(cardShowsDraw([drawn(4), realigned()], 1)).toBe(false);
    expect(countryFx(7, held, [drawn(4), realigned()], 1, false)!.chip).toBe("LIO 5 v SAE 3");
  });

  it("the tech race's step is not on the card, so the chip stays for it alone", () => {
    expect(drawChip(intervened({ tech: 1 }), true)).toBe("+ 1 tech");
    expect(drawChipName(intervened({ tech: 1 }), true)).toBe("Plus 1 tech");
  });
});
