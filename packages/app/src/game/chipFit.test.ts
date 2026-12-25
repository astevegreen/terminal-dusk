// Which lasting chips stay in their one row (#1106): the order they are kept in, and what fits beside "+N more".
import { describe, expect, it } from "vitest";
import { keepOrder, outOfRow } from "./chipFit.ts";
import { chipsOf } from "./lastingChips.ts";
import type { Lasting } from "./lastingChips.ts";

const expires = { kind: "turnEnd", turn: 1 } as const;
const modifier = (source: string) => ({ source, mod: { hook: "opsValue", side: "both", add: -1 } as const, expires });
const trigger = (source: string) => ({ source, hook: "cardPlayed" as const, do: [], expires });
const pub: Lasting = {
  modifiers: [modifier("m1"), modifier("m2")],
  triggers: [trigger("t1"), trigger("t2")],
  markers: ["k1", "k2"],
};

const kept = (lasting: Lasting, beat?: Parameters<typeof chipsOf>[1]): string[] => {
  const chips = chipsOf(lasting, beat, () => undefined);
  return keepOrder(chips, lasting).map((i) => chips[i]!.marker ?? chips[i]!.card!);
};

describe("keepOrder", () => {
  it("keeps modifiers first, then triggers, then markers, the last made first in each", () => {
    expect(kept(pub)).toEqual(["m2", "m1", "t2", "t1", "k2", "k1"]);
  });

  it("keeps the chip whose card is firing, ending or being set before every other", () => {
    expect(kept(pub, { kind: "triggerFired", visibility: "public", source: "t1", hook: "cardPlayed" })[0]).toBe("t1");
    const { mod } = modifier("m1");
    expect(kept(pub, { kind: "modifierEnded", visibility: "public", source: "m1", mod })[0]).toBe("m1");
    expect(kept(pub, { kind: "marker", visibility: "public", label: "k3", lasting: true })[0]).toBe("k3");
    expect(kept(pub, { kind: "marker", visibility: "public", label: "k1", lasting: true })[0]).toBe("k1");
  });

  it("counts a card that both changes something and waits to fire as a modifier, by its newest change", () => {
    const both = { ...pub, modifiers: [modifier("t1"), modifier("m1"), modifier("t1")] };
    expect(kept(both)).toEqual(["t1", "m1", "t2", "k2", "k1"]);
  });
});

describe("outOfRow", () => {
  const row = { room: 200, gap: 4, more: 40 };

  it("leaves none out when they all fit exactly, with no place kept for the button", () => {
    expect(outOfRow([98, 98], [0, 1], row)).toEqual([]);
    expect(outOfRow([98, 98.4], [0, 1], row)).toEqual([]);
    expect(outOfRow([], [], row)).toEqual([]);
  });

  it("leaves out the last to keep once the button has its place", () => {
    expect(outOfRow([98, 99], [1, 0], row)).toEqual([0]);
    expect(outOfRow([50, 50, 50, 50], [3, 2, 1, 0], row)).toEqual([0, 1]);
  });

  it("passes over a chip that does not fit and keeps a shorter one after it", () => {
    expect(outOfRow([30, 150, 90], [2, 1, 0], row)).toEqual([1]);
  });

  it("leaves every chip out when not even one fits, so no name is cut", () => {
    expect(outOfRow([190, 300], [0, 1], row)).toEqual([0, 1]);
  });
});
