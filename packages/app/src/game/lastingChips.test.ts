// Which chips stand for what lasts, and what the beat playing does to them (#892).
import type { ActiveModifier, ActiveTrigger, GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { chipsOf } from "./lastingChips.ts";

const expires = { kind: "turnEnd", turn: 1 } as const;
const mod = (source: string): ActiveModifier => ({
  source,
  mod: { hook: "opsValue", side: "both", add: -1 },
  expires,
});
const trigger = (source: string): ActiveTrigger => ({ source, hook: "cardPlayed", do: [], expires });
const fired = (source: string): GameEvent => ({
  kind: "triggerFired",
  visibility: "public",
  source,
  hook: "cardPlayed",
});
const modEnded = (source: string): GameEvent => ({
  kind: "modifierEnded",
  visibility: "public",
  source,
  mod: mod(source).mod,
});

describe("the chips for what lasts", () => {
  it("has one for each card in force, once, modifiers first", () => {
    const pub = { modifiers: [mod("a"), mod("b")], triggers: [trigger("b"), trigger("c")] };
    expect(chipsOf(pub, undefined)).toEqual([
      { card: "a", beat: null },
      { card: "b", beat: null },
      { card: "c", beat: null },
    ]);
  });

  it("pulses the chip of a trigger that fires and fades that of a change that ends, in their beat only", () => {
    const pub = { modifiers: [mod("a")], triggers: [trigger("b")] };
    expect(chipsOf(pub, fired("b"))).toEqual([
      { card: "a", beat: null },
      { card: "b", beat: "pulse" },
    ]);
    expect(chipsOf(pub, modEnded("a"))[0]).toEqual({ card: "a", beat: "fade" });
    const ended: GameEvent = { kind: "triggerEnded", visibility: "public", source: "b", hook: "cardPlayed" };
    expect(chipsOf(pub, ended)[1]).toEqual({ card: "b", beat: "fade" });
  });

  it("gives a change the frame never listed a chip for its beat alone, and other events no motion", () => {
    const none = { modifiers: [], triggers: [] };
    expect(chipsOf(none, modEnded("a"))).toEqual([{ card: "a", beat: "fade" }]);
    expect(chipsOf(none, { kind: "triggerSet", visibility: "public", source: "a", hook: "turnEnd" })).toEqual([]);
  });
});
