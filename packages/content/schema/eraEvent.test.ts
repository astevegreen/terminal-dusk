// The schema of an era's event (#1106): it is no card, it takes only steps that need no player, and it refuses the same
// steps as the engine, which createGame checks again.
import { createGame, seedHash } from "@terminal-dusk/engine";
import type { EraEventDef, Setup } from "@terminal-dusk/engine";
import { describe, expect, expectTypeOf, it } from "vitest";
import { eraEventSchema } from "./eraEvent.ts";
import type { EraEvent } from "./eraEvent.ts";
import { schemas } from "./index.ts";
import { drawFor, pickCard, validCard, yesNo } from "./test/cards.ts";

const { text } = validCard();
const marker = { op: "marker", label: "ran" };
const event = (effect: unknown[] = [marker]) => ({ id: "test-event", era: "late", effect, text });
const issues = (data: unknown) => eraEventSchema.safeParse(data).error?.issues ?? [];
const paths = (data: unknown) => issues(data).map((issue) => issue.path);
const ifOn = (cond: object, then: unknown[], otherwise: unknown[] = []) => ({ op: "if", cond, then, else: otherwise });
const turnEnd = { kind: "turnEnd" };
const mod = { hook: "opsValue", side: "both", add: 1 };

const ALLOWED = {
  "a yes/no": yesNo,
  "a yes/no to both": { ...yesNo, who: "both" },
  "a marker": marker,
  "a lasting marker": { ...marker, lasting: true },
  "an if on who goes first": ifOn({ op: "goesFirst", side: "lio" }, [marker]),
  "a forEach": { op: "forEach", over: ["a"], bind: "x", do: [marker] },
  "points to place": { op: "spendPoints", side: "lio", amount: 3, in: { countries: ["poland"] }, placeOnly: true },
  "influence added": { op: "addInfluence", side: "lio", country: "poland", amount: 1 },
  "influence removed": { op: "removeInfluence", side: "sae", country: "poland", amount: 1 },
  "a score move": { op: "moveScore", towards: "sae", by: 1 },
  "a rule change": { op: "modifier", mod, duration: turnEnd },
  "a hand shown": { op: "revealHand", side: "sae" },
  "a fall of Escalation": { op: "escalate", by: -1 },
};
const REFUSED = {
  "a playedBy test": ifOn({ op: "playedBy", side: "lio" }, [marker]),
  "a draw": drawFor,
  "a rise of Escalation": { op: "escalate", by: 1 },
  "a discard": { op: "discardFromHand", side: "lio", count: 1 },
  "a number added to": { op: "addToNumber", var: "n", amount: 1 },
  "a reaction left for later": { op: "trigger", hook: "turnEnd", do: [marker], duration: turnEnd },
};
const setup: Setup = {
  seedHash: seedHash("seed"),
  hands: { lio: ["a", "b"], sae: ["c", "d"] },
  deck: [],
  turns: 1,
  playsPerTurn: 1,
  handSize: 2,
  contingency: { lio: [1, 2, 3], sae: [1, 2, 3], world: [1, 2, 3] },
};
const cards = ["a", "b", "c", "d"].map((id) => ({
  id,
  era: "early",
  ops: 1,
  affiliation: "neutral" as const,
  effect: [],
}));
/** What createGame says of a ruleset whose one event does `step`: null when it takes it. */
const engineSays = (step: unknown): string | null => {
  const { id, era, effect } = event([step]);
  const r = createGame({ id: "test", cards, eraEvents: [{ id, era, effect } as EraEventDef] }, setup, "seed");
  return r.ok ? null : r.error.code;
};

describe("the era event schema", () => {
  it("is the one content:check uses for packages/content/eraEvents/", () => {
    expect(schemas["eraEvents"]).toBe(eraEventSchema);
  });

  it.each(Object.entries(ALLOWED))("takes %s, at any depth, as the engine does", (_what, step) => {
    const inside = ifOn({ op: "goesFirst", side: "sae" }, [], [{ op: "forEach", over: ["a"], bind: "y", do: [step] }]);
    expect([paths(event([step])), paths(event([inside]))]).toEqual([[], []]);
    expect(engineSays(step)).toBeNull();
  });

  it.each(Object.entries(REFUSED))("refuses %s, saying where, as the engine does", (_what, step) => {
    expect(paths(event([marker, step]))).toEqual([["effect", 1]]);
    const inside = ifOn({ op: "goesFirst", side: "sae" }, [], [{ op: "forEach", over: ["a"], bind: "y", do: [step] }]);
    expect(paths(event([inside]))).toEqual([["effect", 0, "else", 0, "do", 0]]);
    expect(paths(event([ifOn({ op: "goesFirst", side: "sae" }, [step])]))).toEqual([["effect", 0, "then", 0]]);
    for (const issue of issues(event([step]))) expect(issue.message).toMatch(/^Nobody plays an era's event/);
    expect(engineSays(step)).toBe("invalidRuleset");
  });

  it.each([
    ["a card choice", pickCard],
    ["points marked as a play's", { ...ALLOWED["points to place"], play: true }],
    ["points marked as a card's", { ...ALLOWED["points to place"], cardPoints: true }],
  ])("refuses %s, which no effect may hold, as the engine does", (_what, step) => {
    expect(issues(event([step])).length).toBeGreaterThan(0);
    expect(issues(event([ifOn({ op: "goesFirst", side: "sae" }, [step])])).length).toBeGreaterThan(0);
    expect(engineSays(step)).toBe("invalidRuleset");
  });

  it("refuses a country or a region the map lacks", () => {
    expect(issues(event([{ ...ALLOWED["influence added"], country: "atlantis" }])).length).toBeGreaterThan(0);
    expect(issues(event([{ ...ALLOWED["points to place"], in: { regions: ["atlantis"] } }])).length).toBeGreaterThan(0);
  });

  it("refuses what only a card has, an event that does nothing, and one with a text missing", () => {
    expect(issues({ ...event(), affiliation: "neutral" }).length).toBeGreaterThan(0);
    expect(issues({ ...event(), ops: 2 }).length).toBeGreaterThan(0);
    expect(issues({ ...event(), flags: { removeAfterEvent: true } }).length).toBeGreaterThan(0);
    expect(paths(event([]))).toEqual([["effect"]]);
    expect(paths({ ...event(), text: { ...text, history: undefined } })).toEqual([["text", "history"]]);
  });

  it("gives an event the engine can use", () => {
    expectTypeOf<Omit<EraEvent, "text">>().toExtend<EraEventDef>();
  });
});
