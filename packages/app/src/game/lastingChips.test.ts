// Which chips stand for what lasts, and what the beat playing does to them (#892).
import type { ActiveModifier, ActiveTrigger, GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { markerName } from "../displayText.ts";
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

describe("the chips for the lasting markers (#920)", () => {
  const none = { modifiers: [], triggers: [] };
  const setBy = (label: string): string | undefined =>
    ({ "union founded": "e1-lio-001", "proxy war": "e3-sae-008" })[label];
  const set = (label: string): GameEvent => ({ kind: "marker", visibility: "public", label, lasting: true });

  it("has none before a marker is set", () => {
    expect(chipsOf({ ...none, markers: [] }, undefined, setBy)).toEqual([]);
  });

  it("names each marker set, in the order set, after the cards in force, and keeps the card that set it", () => {
    const pub = { modifiers: [mod("a")], triggers: [], markers: ["proxy war", "union founded"] };
    expect(chipsOf(pub, undefined, setBy)).toEqual([
      { card: "a", beat: null },
      { card: "e3-sae-008", marker: "proxy war", beat: null },
      { card: "e1-lio-001", marker: "union founded", beat: null },
    ]);
  });

  it("keeps a marker whose card is unknown, with no card to open", () => {
    expect(chipsOf({ ...none, markers: ["test label"] }, undefined, setBy)).toEqual([
      { card: undefined, marker: "test label", beat: null },
    ]);
  });

  it("brings a marker's chip in on the beat that sets it, pulsing, before the frame lists it", () => {
    expect(chipsOf({ ...none, markers: [] }, set("union founded"), setBy)).toEqual([
      { card: "e1-lio-001", marker: "union founded", beat: "pulse" },
    ]);
    expect(chipsOf({ ...none, markers: ["union founded"] }, set("union founded"), setBy)).toEqual([
      { card: "e1-lio-001", marker: "union founded", beat: "pulse" },
    ]);
  });

  it("gives a one-turn marker no chip", () => {
    const plain: GameEvent = { kind: "marker", visibility: "public", label: "union founded" };
    expect(chipsOf({ ...none, markers: [] }, plain, setBy)).toEqual([]);
  });
});

describe("a lasting marker's name (#920)", () => {
  it("is its label with a capital first letter, as the card's 'Lasting: <Name>' writes it", () => {
    expect(markerName("one country, two systems")).toBe("One country, two systems");
    expect(markerName("")).toBe("");
  });
});
