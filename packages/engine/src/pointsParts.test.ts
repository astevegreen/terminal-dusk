// pointsParts (#914): a card's points now, and what changed them, always summing to what the engine spends.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pointsBonus } from "./abilities.ts";
import { modifiedOps } from "./modifiers.ts";
import { pointsParts } from "./pointsParts.ts";
import type { ActiveModifier, AbilityState, PublicState, Side } from "./types.ts";

type Pub = Pick<PublicState, "modifiers" | "abilities">;

const mod = (source: string, side: Side | "both", add: number, min?: number): ActiveModifier => ({
  source,
  mod: { hook: "opsValue", side, add, ...(min === undefined ? {} : { min }) },
  expires: { kind: "turnEnd", turn: 1 },
});

const command = (ready: boolean): Record<Side, AbilityState> => ({
  lio: { id: "resilientInstitutions", perTurn: 1, used: 0 },
  sae: { id: "unifiedCommand", bonus: 1, ready, used: 0 },
});

describe("pointsParts", () => {
  it("is the printed value with no parts when nothing changes it", () => {
    expect(pointsParts({ modifiers: [] }, 2, "lio")).toEqual({ total: 2, parts: [] });
  });

  it("names Unified command's ready bonus last: 2, +1 Unified command makes 3", () => {
    const pub: Pub = { modifiers: [], abilities: command(true) };
    expect(pointsParts(pub, 2, "sae")).toEqual({ total: 3, parts: [{ kind: "unifiedCommand", add: 1 }] });
    expect(pointsParts({ ...pub, abilities: command(false) }, 2, "sae")).toEqual({ total: 2, parts: [] });
  });

  it("names the card whose modifier changed the value: 2, -1 Desert Storm Coalition makes 1", () => {
    const pub: Pub = { modifiers: [mod("e1-lio-006", "sae", -1)] };
    expect(pointsParts(pub, 2, "sae")).toEqual({
      total: 1,
      parts: [{ kind: "modifier", card: "e1-lio-006", add: -1 }],
    });
  });

  it("leaves out modifiers for the other side and those that changed nothing", () => {
    const pub: Pub = { modifiers: [mod("a", "lio", -1), mod("b", "sae", -1, 3)] };
    expect(pointsParts(pub, 3, "sae")).toEqual({ total: 3, parts: [] });
  });

  it("gives the change a modifier really made after its own min", () => {
    const pub: Pub = { modifiers: [mod("a", "both", -2, 1)] };
    expect(pointsParts(pub, 2, "lio")).toEqual({ total: 1, parts: [{ kind: "modifier", card: "a", add: -1 }] });
  });

  it("adds a floor part when the value would fall below 0", () => {
    const pub: Pub = { modifiers: [mod("a", "both", -3)] };
    expect(pointsParts(pub, 1, "lio")).toEqual({
      total: 0,
      parts: [
        { kind: "modifier", card: "a", add: -3 },
        { kind: "floor", add: 2 },
      ],
    });
  });

  it("always totals modifiedOps plus pointsBonus, and the printed value plus its parts is the total", () => {
    const side = fc.constantFrom<Side>("lio", "sae");
    const modArb = fc
      .record({
        side: fc.constantFrom<Side | "both">("lio", "sae", "both"),
        add: fc.integer({ min: -4, max: 4 }).filter((n) => n !== 0),
        min: fc.option(fc.integer({ min: 0, max: 4 }), { nil: undefined }),
      })
      .map(({ side: s, add, min }) => mod("x", s, add, min));
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 4 }),
        fc.array(modArb, { maxLength: 5 }),
        fc.boolean(),
        side,
        (ops, mods, ready, s) => {
          const pub: Pub = { modifiers: mods, abilities: command(ready) };
          const { total, parts } = pointsParts(pub, ops, s);
          expect(total).toBe(modifiedOps(ops, mods, s) + pointsBonus(pub, s));
          expect(ops + parts.reduce((sum, p) => sum + p.add, 0)).toBe(total);
          expect(parts.every((p) => p.add !== 0)).toBe(true);
        },
      ),
    );
  });
});
